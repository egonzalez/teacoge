import { useState } from "react";
import { MapPin, ExternalLink, Copy, Check } from "lucide-react";

import { coordsOf, mapsUrl, bingUrl, type Coords } from "@/lib/geo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

/** Abre el enlace en ventana nueva; si el navegador la bloquea, vuelve atrás. */
function openLink(url: string) {
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (win) return;
  // Dentro de una vista previa embebida la ventana nueva puede estar bloqueada;
  // en lugar de navegar el iframe al mapa (que se rechaza y muestra un error),
  // volvemos a la pantalla anterior de registros.
  window.history.back();
}

/** Botón que abre la ubicación del registro en un mapa (sin mostrar coordenadas). */
export function LocationButton({ row }: { row: Record<string, unknown> }) {
  const coords = coordsOf(row);
  const [open, setOpen] = useState(false);
  if (!coords) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label="Ver ubicación en el mapa"
        title="Ver ubicación en el mapa"
        className="grid size-8 shrink-0 place-items-center rounded-md bg-mint/15 text-mint"
      >
        <MapPin className="size-4" />
      </button>
      <MapDialog coords={coords} open={open} onOpenChange={setOpen} />
    </>
  );
}

function MapDialog({
  coords,
  open,
  onOpenChange,
}: {
  coords: Coords;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = `${coords.latitude}, ${coords.longitude}`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="left-0 top-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 content-start overflow-y-auto rounded-none sm:rounded-none [&>button]:right-5 [&>button]:top-5" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Ubicación del registro</DialogTitle>
          <DialogDescription>Elige dónde quieres abrir el mapa.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Button onClick={() => openLink(mapsUrl(coords))}>
            <ExternalLink className="size-4" /> Abrir en Google Maps
          </Button>
          <Button variant="secondary" onClick={() => openLink(bingUrl(coords))}>
            <ExternalLink className="size-4" /> Abrir en Bing Maps
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Ubicación copiada" : "Copiar ubicación"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
