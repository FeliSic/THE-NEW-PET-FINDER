// src/app/manifest.ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pet Finder",
    short_name: "Pet Finder",
    description: "Ayudá a reunir mascotas con sus familias en 9 de Julio",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#eef2ff",
    theme_color: "#4f46e5",
    lang: "es-AR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
