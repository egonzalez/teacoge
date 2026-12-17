import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PHOTO_BUCKET } from "@/components/PatientAvatar";
import { supabase } from "@/integrations/supabase/client";
import { loadMulberry } from "@/lib/mulberry";
import { mulberryUrl, type MulberryIndex } from "@/lib/mulberrySearch";

/** Catálogo Mulberry compartido por todas las pantallas. */
export function useMulberry() {
  // Fuera de la caché de consultas: el índice usa Map y no debe guardarse en el dispositivo.
  const [data, setData] = useState<MulberryIndex | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadMulberry().then((index) => { if (alive) setData(index); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return { data };
}

/** URL temporal firmada para ver una imagen propia subida por la familia. */
export function usePictogramImageUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["pictogram-image", path],
    enabled: Boolean(path),
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      if (!path) return null;
      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(path, 60 * 60);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  });
}

/** Sube una imagen propia al almacenamiento seguro de la persona y devuelve su ruta. */
export async function uploadPictogramImage(patientId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const path = `${patientId}/pictograms/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, { contentType: file.type || "image/png" });
  if (error) throw new Error(error.message);
  return path;
}

/** Imagen de un pictograma: propia (ruta firmada) o del catálogo Mulberry. */
export function PictogramImage({
  symbolId,
  imagePath,
  className,
  alt = "",
}: {
  symbolId?: number | null | undefined;
  imagePath?: string | null | undefined;
  className?: string;
  alt?: string;
}) {
  const { data: signed } = usePictogramImageUrl(imagePath);
  const { data: catalog } = useMulberry();
  const symbol = !imagePath && symbolId ? catalog?.byId.get(symbolId) : undefined;
  const src = imagePath ? signed : symbol ? mulberryUrl(symbol) : null;
  if (!src) return <span aria-hidden className={`inline-block ${className ?? ""}`} />;
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
