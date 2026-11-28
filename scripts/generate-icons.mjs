// scripts/generate-icons.mjs  →  node scripts/generate-icons.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#4f46e5"/>
  <g fill="#ffffff" transform="translate(0 -14)">
    <ellipse cx="256" cy="322" rx="88" ry="72"/>
    <ellipse cx="168" cy="236" rx="30" ry="40" transform="rotate(-22 168 236)"/>
    <ellipse cx="224" cy="192" rx="30" ry="42" transform="rotate(-7 224 192)"/>
    <ellipse cx="288" cy="192" rx="30" ry="42" transform="rotate(7 288 192)"/>
    <ellipse cx="344" cy="236" rx="30" ry="40" transform="rotate(22 344 236)"/>
  </g>
</svg>`;

const icons = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512], // el dibujo ya queda dentro de la zona segura
  ["apple-touch-icon.png", 180],
];

await mkdir("public/icons", { recursive: true });
for (const [name, size] of icons) {
  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(`public/icons/${name}`);
}
console.log("Íconos generados en public/icons");
