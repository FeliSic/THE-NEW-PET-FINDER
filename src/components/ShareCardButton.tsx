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
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyDialog, setStoryDialog] = useState(false);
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
        return;
      }
    }
    await copyLink();
  };

  // Genera la imagen y COPIA EL LINK ANTES de abrir cualquier sheet nativo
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
      // El link queda en el portapapeles ANTES de que el sheet tape la pantalla
      await navigator.clipboard.writeText(url).catch(() => {});
      setStoryFile(file);
      setStoryDialog(true);
    } catch {
      showToast("No se pudo generar la imagen para historias.");
    } finally {
      setBusy(false);
    }
  };

  // Se ejecuta después de que el usuario leyó las instrucciones y confirmó
  const confirmStoryShare = async () => {
    setStoryDialog(false);
    const file = storyFile;
    setStoryFile(null);
    if (!file) return;

    if (
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: "Pet Finder",
          text: getText(),
        });
      } catch {
        // canceló el sheet: el link igual quedó copiado
      }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast(
        "Imagen descargada y link copiado. Subila a tu historia y pegá la URL en un sticker de Enlace.",
      );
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

      {/* Diálogo de instrucciones: aparece ANTES del sheet nativo */}
      {storyDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="mb-3 text-base font-semibold text-gray-900">
              Compartir en tu historia
            </h3>
            <ol className="mb-4 space-y-2 text-sm text-gray-700">
              <li>1. Ya copiamos el link del reporte a tu portapapeles.</li>
              <li>2. En el menú que va a aparecer, elegí Instagram.</li>
              <li>
                3. En el editor de historias, agregá un sticker de Enlace y pegá
                el link.
              </li>
            </ol>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStoryDialog(false);
                  setStoryFile(null);
                }}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "flex-1",
                )}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmStoryShare}
                className={cn(buttonVariants({ size: "sm" }), "flex-1")}
              >
                Elegir Instagram
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-center text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
