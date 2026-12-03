// src/components/ReportMapView.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Locate, LocateFixed, ShieldAlert } from "lucide-react";
import MapView from "@/components/MapViewLoader";
import { cn } from "@/lib/utils";
import { haversineMeters, SEARCH_RADIUS_METERS } from "@/lib/geo-shared";

type TrackStatus = "idle" | "starting" | "active" | "error";

interface ReportMapViewProps {
  lat: number;
  lng: number;
  petName: string;
  radiusMeters?: number;
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

export default function ReportMapView({
  lat,
  lng,
  petName,
  radiusMeters = SEARCH_RADIUS_METERS,
}: ReportMapViewProps) {
  const [status, setStatus] = useState<TrackStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [permState, setPermState] = useState<PermissionState | "unknown">(
    "unknown",
  );
  const watchRef = useRef<number | null>(null);

  // Estado del permiso sin pedirlo: evita el error de consola "User has not
  // allowed access to system location" cuando el sitio ya está bloqueado.
  useEffect(() => {
    if (!("permissions" in navigator)) return;
    let cancelled = false;
    let perm: PermissionStatus | null = null;

    navigator.permissions
      .query({ name: "geolocation" })
      .then((s) => {
        if (cancelled) return;
        perm = s;
        setPermState(s.state);
        s.onchange = () => setPermState(s.state);
      })
      .catch(() => {
        // Safari y otros no soportan query de geolocation: se ignora
      });

    return () => {
      cancelled = true;
      if (perm) perm.onchange = null;
    };
  }, []);

  // Si el componente se desmonta, el GPS se apaga siempre
  useEffect(() => {
    return () => {
      if (watchRef.current !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchRef.current);
        watchRef.current = null;
      }
    };
  }, []);

  const stopTracking = () => {
    if (watchRef.current !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
    setUserPos(null);
    setAccuracy(null);
    setErrorMsg(null);
    setStatus("idle"); // vuelve a su estado inicial transparente
  };

  const startTracking = () => {
    if (!("geolocation" in navigator)) {
      setStatus("error");
      setErrorMsg("Tu navegador no soporta geolocalización.");
      return;
    }
    if (permState === "denied") {
      setStatus("error");
      setErrorMsg(
        "La ubicación está bloqueada para este sitio. Tocá el candado de la barra de direcciones, permití Ubicación y volvé a intentar.",
      );
      return;
    }

    setStatus("starting");
    setErrorMsg(null);

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAccuracy(pos.coords.accuracy);
        setStatus("active");
      },
      (err) => {
        watchRef.current = null;
        setUserPos(null);
        setAccuracy(null);
        setStatus("error");
        if (err.code === err.PERMISSION_DENIED) {
          setPermState("denied");
          setErrorMsg(
            "Permiso de ubicación denegado. Habilitalo desde el candado de la barra de direcciones y probá de nuevo.",
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setErrorMsg(
            "No hay señal de ubicación disponible. Probá al aire libre o con el GPS activado.",
          );
        } else {
          setErrorMsg(
            "No pudimos obtener tu ubicación a tiempo. Probá de nuevo.",
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
    watchRef.current = id;
  };

  const distance = userPos ? haversineMeters(userPos, { lat, lng }) : null;
  const inside = distance !== null && distance <= radiusMeters;

  return (
    <div className="space-y-3">
      {/* Botón y estado: SOLO mobile */}
      <div className="space-y-2 md:hidden">
        <button
          type="button"
          onClick={
            status === "idle" || status === "error"
              ? startTracking
              : stopTracking
          }
          disabled={status === "starting"}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors",
            status === "active"
              ? "border-green-600 bg-green-600 text-white hover:bg-green-700"
              : "border-input bg-transparent text-gray-700 hover:bg-gray-100",
          )}
        >
          {status === "starting" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : status === "active" ? (
            <LocateFixed className="h-4 w-4" />
          ) : permState === "denied" ? (
            <ShieldAlert className="h-4 w-4 text-red-600" />
          ) : (
            <Locate className="h-4 w-4" />
          )}
          {status === "starting"
            ? "Buscando ubicación..."
            : status === "active"
              ? "Mi ubicación activa — tocá para apagar"
              : permState === "denied"
                ? "Ubicación bloqueada — cómo habilitarla"
                : "Habilitar mi ubicación"}
        </button>

        {status === "error" && errorMsg && (
          <p className="text-xs text-red-600">{errorMsg}</p>
        )}

        {status === "active" && distance !== null && (
          <div
            className={cn(
              "rounded-md p-2 text-center text-sm font-medium",
              inside
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700",
            )}
          >
            {inside
              ? `🎯 Estás dentro de la zona de búsqueda de ${petName}`
              : `Estás a ${formatDistance(distance)} de la zona de búsqueda`}
            {accuracy !== null && (
              <span className="mt-0.5 block text-[11px] font-normal opacity-80">
                Precisión del GPS: ±{Math.round(accuracy)} m
              </span>
            )}
          </div>
        )}
      </div>

      <MapView
        lat={lat}
        lng={lng}
        petName={petName}
        radiusMeters={radiusMeters}
        userLocation={userPos}
      />
    </div>
  );
}
