import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export const USER_PHOTO_BUCKET = "user-photos";

export function UserAvatar({
  path,
  name,
  className = "size-8",
  fallback,
}: {
  path?: string | null;
  name: string;
  className?: string;
  fallback: React.ReactNode;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }
    void supabase.storage
      .from(USER_PHOTO_BUCKET)
      .createSignedUrl(path, 3600)
      .then(({ data }) => active && setUrl(data?.signedUrl ?? null));
    return () => {
      active = false;
    };
  }, [path]);

  if (!url) return <>{fallback}</>;
  return <img src={url} alt={`Foto de ${name}`} className={`${className} rounded-md object-cover`} />;
}