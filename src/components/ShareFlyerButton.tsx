// src/components/ShareFlyerButton.tsx
"use client";

import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { buildFlyerFile, type ReportShareInfo } from "@/components/ShareCard";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function ShareFlyerButton({
  reportId,
  imageUrl,
  petName,
  type,
  locationRef,
}: ReportShareInfo) {
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string, ms = 6000) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), ms);
  };

  const onFlyer = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const url = `${window.location.origin}/dashboard/report/${reportId}`;
      const file = await buildFlyerFile({
        reportId,
        imageUrl,
        petName,
        type,
        locationRef,
        url,
      });

      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        // Toast ANTES del sheet: es lo único que alcanzás a leer en mobile
        showToast(
          "El folleto se abre en el menú de tu teléfono: guardalo o imprimilo desde ahí.",
          4000,
        );
        await navigator.share({
          files: [file],
          title: "Folleto Pet Finder",
          text: `Folleto de ${petName} para imprimir y difundir`,
        });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(a.href);
        showToast(
          "Folleto descargado: imprimilo y pegalo por tu zona. El QR lleva directo al reporte.",
        );
      }
    } catch {
      showToast("No se pudo generar el folleto.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={onFlyer}
        title="Generar folleto para imprimir (con QR)"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "h-8 w-8 shrink-0 transition-colors",
        )}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Printer className="h-4 w-4" />
        )}
      </button>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-center text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
