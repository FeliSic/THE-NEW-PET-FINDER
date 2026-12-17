// src/lib/report-actions.ts
"use server";

import sharp from "sharp";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reportSchema } from "@/lib/schemas";
import { uploadImageToCloudinary, deleteImage } from "@/lib/cloudinary";
import { obfuscateCoordinates } from "@/lib/geoUtils";
import { revalidatePath } from "next/cache";
import {
  MAX_ACTIVE_REPORTS_PER_USER,
  MAX_IMAGE_BYTES,
  MAX_REPORTS_PER_HOUR,
} from "@/lib/report-limits";
import { sendNewReportNotification } from "@/lib/push";

// Valida que sea una imagen real, la achica y elimina el EXIF (GPS incluido)
type SanitizeResult = { ok: true; file: File } | { ok: false; error: string };

async function sanitizeImage(file: File): Promise<SanitizeResult> {
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: "La foto supera los 5 MB. Probá con una más liviana.",
    };
  }
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const output = await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();
    return {
      ok: true,
      file: new File([new Uint8Array(output)], "report.webp", {
        type: "image/webp",
      }),
    };
  } catch {
    return { ok: false, error: "El archivo no es una imagen válida" };
  }
}

export async function createReport(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Debes iniciar sesión para crear un reporte" };
  }
  const userId = session.user.id;

  const rawData = {
    type: formData.get("type"),
    species: formData.get("species"),
    petName: formData.get("petName") || "",
    description: formData.get("description"),
    lat: parseFloat(formData.get("lat") as string),
    lng: parseFloat(formData.get("lng") as string),
    contactInfo: formData.get("contactInfo"),
    locationRef: formData.get("locationRef") || "",
    reward: formData.get("reward") === "on",
    rewardAmount: (formData.get("rewardAmount") as string) || "0",
    image: formData.get("image"),
  };

  const parsed = reportSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;

  // Rate limit simple por usuario
  const WINDOW_MS = 60 * 60 * 1000;
  const since = new Date(Date.now() - WINDOW_MS);

  const recent = await prisma.report.findMany({
    where: { userId, createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
    take: MAX_REPORTS_PER_HOUR,
  });
  if (recent.length >= MAX_REPORTS_PER_HOUR) {
    const freesAt = recent[0].createdAt.getTime() + WINDOW_MS;
    const mins = Math.max(1, Math.ceil((freesAt - Date.now()) / 60000));
    return {
      error: `Podés crear hasta ${MAX_REPORTS_PER_HOUR} reportes por hora. Probá de nuevo en ~${mins} min.`,
    };
  }
  const activeCount = await prisma.report.count({
    where: { userId, status: "ACTIVE" },
  });
  if (activeCount >= MAX_ACTIVE_REPORTS_PER_USER) {
    return {
      error: `Ya tenés ${MAX_ACTIVE_REPORTS_PER_USER} reportes activos. Marcá alguno como resuelto antes de crear otro.`,
    };
  }
  const cleanImage = await sanitizeImage(data.image);
  if (!cleanImage.ok) {
    return { error: cleanImage.error };
  }

  let uploaded: { url: string; publicId: string } | null = null;
  let created: {
    id: string;
    type: string;
    petName: string | null;
    locationRef: string | null;
  } | null = null;

  try {
    uploaded = await uploadImageToCloudinary(cleanImage.file);
    const publicCoords = obfuscateCoordinates(data.lat, data.lng, 50);

    created = await prisma.report.create({
      data: {
        type: data.type,
        species: data.species,
        petName: data.petName || null,
        description: data.description,
        contactInfo: data.contactInfo,
        locationRef: data.locationRef || null,
        imageUrl: uploaded.url,
        realLat: data.lat,
        realLng: data.lng,
        publicLat: publicCoords.lat,
        publicLng: publicCoords.lng,
        reward: data.reward,
        rewardAmount: data.reward ? Number(data.rewardAmount ?? 0) : null,
        userId,
      },
    });
  } catch (error) {
    console.error("Error al crear reporte:", error);
    // Si la imagen subió pero el INSERT falló, no la dejamos huérfana
    if (uploaded) await deleteImage(uploaded.publicId);
    return {
      error: "Ocurrió un error al guardar el reporte. Intentá de nuevo.",
    };
  }

  // Fuera del try: el catch de arriba ya retornó, así que acá solo se llega
  // con el reporte creado. Un fallo de push jamás borra la foto de un reporte vivo.
  if (created) await sendNewReportNotification(created);

  revalidatePath("/dashboard");
  return { success: true };
}

export async function resolveReport(reportId: string) {
  if (typeof reportId !== "string" || reportId.length === 0) {
    return { error: "Reporte inválido" };
  }

  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Debes iniciar sesión" };
  }

  try {
    // 1. Verificamos que el reporte exista y pertenezca al usuario
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: { userId: true, status: true },
    });

    if (!report) {
      return { error: "Reporte no encontrado" };
    }

    if (report.userId !== session.user.id) {
      return { error: "No tienes permiso para modificar este reporte" };
    }

    if (report.status === "RESOLVED") {
      return { error: "Este reporte ya está resuelto" };
    }

    // 2. Actualizamos el estado
    const { count } = await prisma.report.updateMany({
      where: { id: reportId, userId: session.user.id, status: "ACTIVE" },
      data: { status: "RESOLVED" },
    });
    if (count === 0)
      return {
        error:
          "No se pudo resolver el reporte (no existe, no es tuyo o ya estaba resuelto)",
      };

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/report/${reportId}`);
    return { success: true };
  } catch (error) {
    console.error("Error al resolver reporte:", error);
    return { error: "Ocurrió un error al actualizar el reporte" };
  }
}
