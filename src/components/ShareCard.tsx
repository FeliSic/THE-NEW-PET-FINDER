// src/lib/shareCard.ts
import QRCode from "qrcode";

export interface ReportShareInfo {
  reportId: string;
  imageUrl: string;
  petName: string;
  type: "LOST" | "FOUND" | "TRANSIT" | "ADOPTION";
  locationRef?: string | null;
}

export interface ShareCardData extends ReportShareInfo {
  url: string;
}

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/* Badge del canvas: un color y un texto por tipo de reporte.
   Texto oscuro sobre amarillo/naranja porque blanco ahí no se lee,
   y el folleto va impreso en papel. */
const CANVAS_BADGE: Record<
  ShareCardData["type"],
  { label: string; fill: string; text: string }
> = {
  LOST: { label: "MASCOTA PERDIDA", fill: "#dc2626", text: "#ffffff" },
  FOUND: { label: "MASCOTA ENCONTRADA", fill: "#16a34a", text: "#ffffff" },
  TRANSIT: { label: "MASCOTA EN TRÁNSITO", fill: "#facc15", text: "#422006" },
  ADOPTION: { label: "MASCOTA EN ADOPCIÓN", fill: "#f97316", text: "#431407" },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen"));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight: "bold" | "normal" = "bold",
): void {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && s > 24) {
    s -= 4;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
}

async function drawPhoto(
  ctx: CanvasRenderingContext2D,
  data: ShareCardData,
  w: number,
  h: number,
): Promise<void> {
  try {
    const img = await loadImage(data.imageUrl);
    drawCover(ctx, img, 0, 0, w, h);
  } catch {
    // Sin foto (CORS o red): placeholder de marca, la tarjeta sale igual
    ctx.fillStyle = "#4f46e5";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.font = `280px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🐾", w / 2, h / 2);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  type: ShareCardData["type"],
  x: number,
  yCenter: number,
): void {
  const meta = CANVAS_BADGE[type];
  ctx.font = `bold 44px ${FONT}`;
  const w = ctx.measureText(meta.label).width + 64;
  ctx.fillStyle = meta.fill;
  roundRect(ctx, x, yCenter - 40, w, 80, 40);
  ctx.fill();
  ctx.fillStyle = meta.text;
  ctx.textBaseline = "middle";
  ctx.fillText(meta.label, x + 32, yCenter);
  ctx.textBaseline = "alphabetic";
}

async function toFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("No se pudo generar la imagen");
  return new File([blob], `${name}.png`, { type: "image/png" });
}

/**
 * Tarjeta 9:16 para historias/reels: foto grande, sin QR.
 * El link va copiado al portapapeles para el sticker de enlace de Instagram.
 */
export async function buildStoryCardFile(data: ShareCardData): Promise<File> {
  const W = 1080;
  const H = 1920;
  const IMG_H = 1350;
  const PAD = 64;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#eef2ff");
  bg.addColorStop(1, "#e0e7ff");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  await drawPhoto(ctx, data, W, IMG_H);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, IMG_H, W, H - IMG_H);

  drawBadge(ctx, data.type, PAD, IMG_H + 110);

  ctx.fillStyle = "#111827";
  fitText(ctx, data.petName || "Sin nombre", W - PAD * 2, 96);
  ctx.fillText(data.petName || "Sin nombre", PAD, IMG_H + 260);

  if (data.locationRef) {
    ctx.fillStyle = "#4b5563";
    fitText(ctx, data.locationRef, W - PAD * 2, 48, "normal");
    ctx.fillText(data.locationRef, PAD, IMG_H + 340);
  }

  ctx.fillStyle = "#6b7280";
  ctx.font = `normal 40px ${FONT}`;
  ctx.fillText("Buscá este reporte en Pet Finder", PAD, H - 150);
  ctx.fillStyle = "#4f46e5";
  fitText(ctx, data.url.replace(/^https?:\/\//, ""), W - PAD * 2, 44);
  ctx.fillText(data.url.replace(/^https?:\/\//, ""), PAD, H - 84);

  return toFile(canvas, `pet-finder-historia-${slugify(data.petName)}`);
}

/**
 * Folleto A4 vertical (1240×1754 @150dpi) para imprimir y pegar:
 * foto, datos y QR grande que lleva directo al reporte.
 */
export async function buildFlyerFile(data: ShareCardData): Promise<File> {
  const W = 1240;
  const H = 2100; // Más alto para que respire todo
  const IMG_H = 980;
  const PAD = 70;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  await drawPhoto(ctx, data, W, IMG_H);

  drawBadge(ctx, data.type, PAD, IMG_H + 100);

  ctx.fillStyle = "#111827";
  fitText(ctx, data.petName || "Sin nombre", W - PAD * 2, 104);
  ctx.fillText(data.petName || "Sin nombre", PAD, IMG_H + 240);

  if (data.locationRef) {
    ctx.fillStyle = "#4b5563";
    fitText(ctx, data.locationRef, W - PAD * 2, 50, "normal");
    ctx.fillText(data.locationRef, PAD, IMG_H + 320);
  }

  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PAD, IMG_H + 370);
  ctx.lineTo(W - PAD, IMG_H + 370);
  ctx.stroke();

  // QR bien grande y centrado verticalmente en el panel inferior
  const qrDataUrl = await QRCode.toDataURL(data.url, {
    margin: 1,
    width: 720,
    color: { dark: "#111827", light: "#ffffff" },
  });
  const qrImg = await loadImage(qrDataUrl);
  const qrSize = 520;
  const qrY = IMG_H + 420;
  ctx.drawImage(qrImg, PAD, qrY, qrSize, qrSize);

  const tx = PAD + qrSize + 56;
  const tw = W - tx - PAD;
  ctx.fillStyle = "#111827";
  fitText(ctx, "Escaneá con tu cámara", tw, 56);
  ctx.fillText("Escaneá con tu cámara", tx, qrY + 120);
  ctx.fillStyle = "#4b5563";
  ctx.font = `normal 44px ${FONT}`;
  ctx.fillText("para ver el reporte,", tx, qrY + 200);
  ctx.fillText("el mapa y contactar.", tx, qrY + 260);

  ctx.fillStyle = "#4f46e5";
  fitText(ctx, data.url.replace(/^https?:\/\//, ""), tw, 38);
  ctx.fillText(data.url.replace(/^https?:\/\//, ""), tx, qrY + 380);

  // Footer con aire abajo para que se vea completo
  ctx.fillStyle = "#9ca3af";
  ctx.font = `normal 36px ${FONT}`;
  ctx.fillText("Pet Finder · 9 de Julio", PAD, H - 70);

  return toFile(canvas, `pet-finder-folleto-${slugify(data.petName)}`);
}
