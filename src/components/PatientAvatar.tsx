import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export const PHOTO_BUCKET = "patient-photos";

/** URL temporal firmada para ver la foto de la persona. */
export function usePatientPhotoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["patient-photo", path],
    enabled: Boolean(path),
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(path!, 60 * 60);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  });
}

export function PatientAvatar({
  path,
  name,
  className = "size-11",
}: {
  path: string | null | undefined;
  name: string;
  className?: string;
}) {
  const { data: url } = usePatientPhotoUrl(path);

  if (url) {
    return (
      <img
        src={url}
        alt={`Foto de ${name}`}
        className={`${className} shrink-0 rounded-md object-cover`}
      />
    );
  }

  return (
    <span
      className={`${className} grid shrink-0 place-items-center rounded-md bg-cream text-ink-soft`}
      aria-hidden="true"
    >
      <UserRound className="size-1/2" />
    </span>
  );
}
