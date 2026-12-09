// src/lib/cloudinary.ts
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Carpeta por entorno: dev sube a su subcarpeta y no ensucia la librería de prod.
// Default = la carpeta de siempre: si falta la variable en un deploy de prod,
// el comportamiento es idéntico al actual.
const FOLDER = process.env.CLOUDINARY_FOLDER ?? "pet-finder";

export type UploadedImage = { url: string; publicId: string };

export async function uploadImageToCloudinary(
  file: File,
): Promise<UploadedImage> {
  const buffer = Buffer.from(await file.arrayBuffer());

  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: FOLDER,
          resource_type: "image", // sharp ya garantiza que es una imagen real
        },
        (error, result) => {
          if (error || !result)
            return reject(error ?? new Error("Upload sin resultado"));
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      )
      .end(buffer);
  });
}

// Best-effort: si falla el borrado, no queremos romper el flujo que ya está fallando
export async function deleteImage(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error("No se pudo borrar la imagen huérfana:", publicId, err);
  }
}
