import { MapPin } from "lucide-react";

import { coordsOf, mapsUrl } from "@/lib/geo";

/** Botón que abre Google Maps con la ubicación del registro (sin mostrar coordenadas). */
export function LocationButton({ row }: { row: Record<string, unknown> }) {
  const coords = coordsOf(row);
  if (!coords) return null;
  return (
    <a
      href={mapsUrl(coords)}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label="Ver ubicación en Google Maps"
      title="Ver ubicación en Google Maps"
      className="grid size-8 shrink-0 place-items-center rounded-md bg-mint/15 text-mint"
    >
      <MapPin className="size-4" />
    </a>
  );
}
