export type Coords = { latitude: number; longitude: number };

/** Pide la ubicación del dispositivo. Devuelve null si no se puede obtener. */
export function currentPosition(): Promise<Coords | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

export function coordsOf(row: Record<string, unknown>): Coords | null {
  const lat = row["latitude"];
  const lng = row["longitude"];
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return { latitude: lat, longitude: lng };
}

export function mapsUrl(c: Coords) {
  return `https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`;
}

export function bingUrl(c: Coords) {
  return `https://www.bing.com/maps?cp=${c.latitude}~${c.longitude}&lvl=17&sp=point.${c.latitude}_${c.longitude}_Ubicación`;
}
