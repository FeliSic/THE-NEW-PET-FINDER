// src/lib/cloudinary-url.ts
const UPLOAD_SEGMENT = "/upload/";

function withTransform(url: string, transform: string): string {
  const i = url.indexOf(UPLOAD_SEGMENT);
  if (i === -1) return url; // URL que no es de Cloudinary: se usa tal cual
  const at = i + UPLOAD_SEGMENT.length;
  return `${url.slice(0, at)}${transform}/${url.slice(at)}`;
}

/** Imagen completa, sin recorte. El animal se ve entero siempre. */
export function fitImageUrl(url: string): string {
  return withTransform(url, "c_fit,w_900,f_auto,q_auto");
}

/** Miniatura desenfocada para el fondo. Pesa ~1-2 KB. */
export function blurImageUrl(url: string): string {
  return withTransform(url, "c_fill,w_40,h_50,e_blur:600,q_auto,f_auto");
}
