import { useQuery } from "@tanstack/react-query";

import { PHOTO_BUCKET } from "@/components/PatientAvatar";
import { supabase } from "@/integrations/supabase/client";

export const arasaacUrl = (id: number | null | undefined) =>
  id ? `https://static.arasaac.org/pictograms/${id}/${id}_300.png` : null;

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

/** Imagen de un pictograma: propia (ruta firmada) o de ARASAAC. */
export function PictogramImage({
  arasaacId,
  imagePath,
  className,
  alt = "",
}: {
  arasaacId?: number | null | undefined;
  imagePath?: string | null | undefined;
  className?: string;
  alt?: string;
}) {
  const { data: signed } = usePictogramImageUrl(imagePath);
  const src = imagePath ? signed : arasaacUrl(arasaacId);
  if (!src) return null;
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
