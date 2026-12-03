// src/components/MapView.tsx
"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SEARCH_RADIUS_METERS } from "@/lib/geo-shared";

interface MapViewProps {
  lat: number;
  lng: number;
  petName: string;
  // Radio del círculo que se dibuja. Tiene que ser mayor que el desplazamiento
  // de obfuscateCoordinates (50 m por eje) para que el punto real quede adentro
  radiusMeters?: number;
  userLocation?: { lat: number; lng: number } | null;
}

export default function MapView({
  lat,
  lng,
  petName,
  radiusMeters = SEARCH_RADIUS_METERS,
  userLocation = null,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Chrome logs "[Intervention] Ignored attempt to cancel a touchmove event
    // with cancelable=false" cuando Leaflet intenta preventDefault durante un
    // scroll ya iniciado. Esos eventos no se pueden cancelar de todos modos:
    // los frenamos en fase de captura para que no lleguen al handler de Leaflet.
    // Los touchmove cancelables (drag real sobre el mapa) pasan intactos.
    const swallowUncancelableTouchMove = (e: TouchEvent) => {
      if (!e.cancelable) e.stopPropagation();
    };
    el.addEventListener("touchmove", swallowUncancelableTouchMove, {
      capture: true,
      passive: true,
    });

    // Zoom dinámico calculado a través del radio del círculo que se dibuja.
    // Se ajusta a la vista para que el círculo quede centrado y visible en cualquier tamaño de pantalla.
    const map = L.map(el, { scrollWheelZoom: false });
    map.fitBounds(L.latLng(lat, lng).toBounds(radiusMeters * 2), {
      padding: [16, 16],
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const circle = L.circle([lat, lng], {
      radius: radiusMeters,
      color: "#4f46e5",
      fillColor: "#4f46e5",
      fillOpacity: 0.2,
    }).addTo(map);

    // Nodos DOM con textContent: petName es texto del usuario y bindPopup
    // con un string lo interpretaría como HTML (XSS)
    const popup = document.createElement("div");
    popup.style.textAlign = "center";
    const name = document.createElement("strong");
    name.textContent = petName;
    const note = document.createElement("div");
    note.style.fontSize = "12px";
    note.textContent = "Zona aproximada del reporte";
    popup.append(name, note);
    circle.bindPopup(popup);

    return () => {
      userMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [lat, lng, petName, radiusMeters]);

  // Segundo effect: SOLO el punto del usuario.
  // No recrea el mapa en cada tick del GPS: mueve el marcador existente.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    const pos: L.LatLngExpression = [userLocation.lat, userLocation.lng];

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(pos);
      return;
    }

    const marker = L.circleMarker(pos, {
      radius: 9,
      color: "#ffffff",
      weight: 2,
      fillColor: "#2563eb",
      fillOpacity: 1,
    }).addTo(map);

    // Mismo criterio anti-XSS que el popup del círculo
    const label = document.createElement("div");
    label.textContent = "Tu ubicación";
    marker.bindPopup(label);

    userMarkerRef.current = marker;
  }, [userLocation, lat, lng, radiusMeters]);

  return (
    <div
      ref={containerRef}
      className="relative z-0 h-125 w-full overflow-hidden rounded-lg border border-gray-200"
    />
  );
}
