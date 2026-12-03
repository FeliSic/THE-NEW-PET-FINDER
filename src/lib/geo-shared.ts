// src/lib/geo-shared.ts
// Módulo plano, SIN "server-only": matemática pura que pueden usar
// cliente y servidor. Nada de crypto ni APIs de Node acá.

/**
 * Radio de la zona de búsqueda que se dibuja y contra el que se compara
 * la ubicación del usuario. Mayor que el desplazamiento máximo de
 * obfuscateCoordinates (~565 m en diagonal) para que el punto real
 * siempre quede adentro del círculo.
 */
export const SEARCH_RADIUS_METERS = 700;

/**
 * Distancia en metros entre dos puntos (fórmula de Haversine).
 */
export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000; // radio terrestre en metros
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
