// src/lib/Report-Type.ts
export const REPORT_TYPES = ["LOST", "FOUND", "TRANSIT", "ADOPTION"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface ReportTypeMeta {
  label: string;
  badge: string;
  dot: string;
  canvas: { fill: string; text: string };
  shareText: (name: string) => string;
}

export const REPORT_TYPE_META: Record<ReportType, ReportTypeMeta> = {
  LOST: {
    label: "PERDIDA",
    badge: "bg-red-500 hover:bg-red-600 text-white",
    dot: "bg-red-500",
    canvas: { fill: "#dc2626", text: "#ffffff" },
    shareText: (n) => `${n} se perdió en 9 de Julio. Ayudá a difundir 🐾`,
  },
  FOUND: {
    label: "ENCONTRADA",
    badge: "bg-green-500 hover:bg-green-600 text-white",
    dot: "bg-green-500",
    canvas: { fill: "#16a34a", text: "#ffffff" },
    shareText: (n) => `${n} fue encontrada en 9 de Julio. Ayudá a difundir 🐾`,
  },
  TRANSIT: {
    label: "EN TRÁNSITO",
    badge: "bg-yellow-400 hover:bg-yellow-500 text-yellow-950",
    dot: "bg-yellow-400",
    canvas: { fill: "#facc15", text: "#422006" },
    shareText: (n) =>
      `${n} necesita un hogar de tránsito en 9 de Julio. Ayudá a difundir 🐾`,
  },
  ADOPTION: {
    label: "EN ADOPCIÓN",
    badge: "bg-orange-500 hover:bg-orange-600 text-orange-950",
    dot: "bg-orange-500",
    canvas: { fill: "#f97316", text: "#431407" },
    shareText: (n) =>
      `${n} busca familia para adopción en 9 de Julio. Ayudá a difundir 🐾`,
  },
};

export function typeMeta(type: string): ReportTypeMeta {
  return REPORT_TYPE_META[type as ReportType] ?? REPORT_TYPE_META.LOST;
}
