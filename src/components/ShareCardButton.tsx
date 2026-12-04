// src/components/ShareCardButton.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Camera,
  Check,
  Globe,
  Link2,
  Loader2,
  MessageCircle,
  Send,
  Share2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropDownMenu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildStoryCardFile,
  type ReportShareInfo,
} from "@/components/ShareCard";

export function ShareCardButton({
  reportId,
  imageUrl,
  petName,
  type,
  locationRef,
}: ReportShareInfo) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const showToast = (msg: string, ms = 6000) => {
    setToast(msg);
    later(() => setToast(null), ms);
  };

  const getUrl = () => `${window.location.origin}/dashboard/report/${reportId}`;

  const getText = () =>
    `${petName} ${type === "LOST" ? "se perdió" : "fue encontrada"} en 9 de Julio. Ayudá a difundir 🐾`;

  const openIntent = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(getUrl());
      setCopied(true);
      later(() => setCopied(false), 2000);
      showToast("Link copiado al portapapeles.", 2500);
    } catch {
      showToast("No se pudo copiar el link en este navegador.");
    }
  };

  // Share nativo del sistema; si no existe o falla, copiamos y avisamos
  const nativeShare = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Pet Finder",
          text: getText(),
          url: getUrl(),
        });
        return;
      } catch {
        return; // el usuario canceló el sheet: no hay nada que hacer
      }
    }
    await copyLink();
  };

  const shareToStory = async () => {
    setBusy(true);
    try {
      const url = getUrl();
      const file = await buildStoryCardFile({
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
        await navigator.share({
          files: [file],
          title: "Pet Finder",
          text: getText(),
        });
        await navigator.clipboard.writeText(url).catch(() => {});
        showToast(
          "Imagen lista. En Instagram: Historia → sticker Enlace → pegá la URL que también copiamos.",
        );
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(a.href);
        await navigator.clipboard.writeText(url).catch(() => {});
        showToast(
          "Imagen descargada y link copiado. Subila a tu historia y pegá la URL en un sticker de Enlace.",
        );
      }
    } catch {
      showToast("No se pudo generar la imagen para historias.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            title="Compartir reporte"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon" }),
              "h-8 w-8 transition-colors",
              copied && "text-green-600 hover:text-green-700",
            )}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onClick={nativeShare}>
            <Share2 className="mr-2 h-4 w-4 text-gray-500" />
            Más opciones…
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              openIntent(
                `https://wa.me/?text=${encodeURIComponent(
                  `${getText()} ${getUrl()}`,
                )}`,
              )
            }
          >
            <MessageCircle className="mr-2 h-4 w-4 text-green-600" />
            WhatsApp
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              openIntent(
                `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                  getUrl(),
                )}`,
              )
            }
          >
            <Globe className="mr-2 h-4 w-4 text-blue-600" />
            Facebook
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              openIntent(
                `https://twitter.com/intent/tweet?text=${encodeURIComponent(
                  getText(),
                )}&url=${encodeURIComponent(getUrl())}`,
              )
            }
          >
            <AtSign className="mr-2 h-4 w-4 text-sky-500" />X / Twitter
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              openIntent(
                `https://t.me/share/url?url=${encodeURIComponent(
                  getUrl(),
                )}&text=${encodeURIComponent(getText())}`,
              )
            }
          >
            <Send className="mr-2 h-4 w-4 text-sky-600" />
            Telegram
          </DropdownMenuItem>
          <DropdownMenuItem onClick={shareToStory}>
            <Camera className="mr-2 h-4 w-4 text-pink-600" />
            Historia de Instagram
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyLink}>
            <Link2 className="mr-2 h-4 w-4 text-gray-500" />
            Copiar link
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-center text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
