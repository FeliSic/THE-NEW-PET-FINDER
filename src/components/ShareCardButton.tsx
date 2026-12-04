// src/components/ShareCardButton.tsx
"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ShareCardButton({ reportId }: { reportId: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = `${window.location.origin}/dashboard/report/${reportId}`;

    // Intentar usar navigator.share si está disponible (mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Mascota encontrada/perdida",
          text: "Mirá este reporte de mascota",
          url,
        });
        return;
      } catch (err) {
        // El usuario canceló el share, no hacemos nada
        return;
      }
    }

    // Fallback: copiar al portapapeles
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Error al copiar:", err);
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleShare}
      className={cn(
        "relative h-8 w-8 transition-colors",
        copied && "text-green-600 hover:text-green-700",
      )}
      title={copied ? "¡Link copiado!" : "Compartir reporte"}
    >
      {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
    </Button>
  );
}
