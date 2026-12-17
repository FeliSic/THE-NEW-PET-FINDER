// src/components/NotifyToggle.tsx
"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { subscribePush, unsubscribePush } from "@/lib/push-actions";

type State = "checking" | "unsupported" | "off" | "on" | "blocked" | "busy";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function NotifyToggle() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let alive = true;
    (async () => {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window) ||
        !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      ) {
        if (alive) setState("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        if (alive) setState("blocked");
        return;
      }

      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();

      if (alive) setState(sub ? "on" : "off");
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function enable() {
    setState("busy");
    try {
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }

      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        ),
      });

      const keys = sub.toJSON().keys as { p256dh: string; auth: string };

      const res = await subscribePush({ endpoint: sub.endpoint, keys });

      if ("error" in res) throw new Error(res.error);

      setState("on");
    } catch (error) {
      console.error("[NotifyToggle] Error en enable:", error);
      setState("off");
    }
  }

  async function disable() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await unsubscribePush(endpoint);
      }

      setState("off");
    } catch (error) {
      console.error("[NotifyToggle] Error en disable:", error);
      setState("off");
    }
  }

  if (state === "unsupported" || state === "checking") {
    console.log("[NotifyToggle] No renderizando button (state:", state, ")");
    return null;
  }

  const on = state === "on";

  return (
    <button
      type="button"
      onClick={() => {
        console.log("[NotifyToggle] onClick ejecutándose, on:", on);
        if (on) {
          disable();
        } else {
          enable();
        }
      }}
      disabled={state === "busy"}
      aria-pressed={on}
      title={
        state === "blocked"
          ? "El navegador bloqueó las notificaciones. Habilitalas desde el candado de la barra de direcciones."
          : on
            ? "Desactivar avisos de reportes nuevos"
            : "Recibir un aviso cuando se publique un reporte nuevo"
      }
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        on
          ? "border-green-600 bg-green-500 text-white shadow-sm hover:bg-green-600"
          : state === "blocked"
            ? "border-amber-300 bg-amber-50 text-amber-800"
            : "border-gray-200 bg-white/80 text-gray-700 hover:border-green-300 hover:bg-white",
      )}
    >
      {state === "busy" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : on ? (
        <BellRing className="h-4 w-4" />
      ) : (
        <Bell className="h-4 w-4" />
      )}
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          on ? "animate-pulse bg-white" : "bg-gray-300",
        )}
      />
      <span className="hidden sm:inline">
        {on
          ? "Avisos ON"
          : state === "blocked"
            ? "Avisos bloqueados"
            : "Activar avisos"}
      </span>
    </button>
  );
}
