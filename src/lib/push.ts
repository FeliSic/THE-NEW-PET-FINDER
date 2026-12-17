// src/lib/push.ts
import { setVapidDetails, sendNotification } from "web-push";
import { prisma } from "@/lib/prisma";

const DOT: Record<string, string> = {
  LOST: "🔴",
  FOUND: "🟢",
  TRANSIT: "🟡",
  ADOPTION: "🟠",
};

const LOWER: Record<string, string> = {
  LOST: "mascota perdida",
  FOUND: "mascota encontrada",
  TRANSIT: "mascota en tránsito",
  ADOPTION: "mascota en adopción",
};

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:contacto@petfinder.local",
    publicKey,
    privateKey,
  );
  configured = true;
  return true;
}

/** Fan-out best-effort: nunca rompe la creación del reporte. */
export async function sendNewReportNotification(report: {
  id: string;
  type: string;
  petName: string | null;
  locationRef: string | null;
}): Promise<void> {
  try {
    if (!configure()) return;
    const subs = await prisma.pushSubscription.findMany();
    if (subs.length === 0) return;

    const name = report.petName?.trim() || "una mascota";
    const payload = JSON.stringify({
      title: `${DOT[report.type] ?? "🐾"} Nuevo reporte de ${LOWER[report.type] ?? "mascota"}`,
      body: `${name}${report.locationRef ? ` · ${report.locationRef}` : ""}. Tocá para ver el reporte y contactar.`,
      url: `/dashboard/report/${report.id}`,
      tag: `report-${report.id}`,
    });

    const results = await Promise.allSettled(
      subs.map((s) =>
        sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
        ),
      ),
    );

    // Suscripciones muertas (404/410): se podan solas
    const dead: string[] = [];
    results.forEach((r, i) => {
      if (r.status === "rejected") {
        const code = (r.reason as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) dead.push(subs[i].endpoint);
      }
    });
    if (dead.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { endpoint: { in: dead } },
      });
    }
  } catch (error) {
    console.error("Push fan-out falló (no afecta al reporte):", error);
  }
}
