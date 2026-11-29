import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";

export type AppMode = "complete" | "therapist";
const KEY = "teacoge-app-mode";
const EVENT = "teacoge-mode-change";

export function useAppMode() {
  const { user } = useAuth();
  const { role } = useProfileIdentity(user?.id);
  const [mode, setMode] = useState<AppMode>("complete");

  useEffect(() => {
    const read = () => {
      const saved = window.localStorage.getItem(KEY);
      setMode(saved === "school" || saved === "therapist" ? "therapist" : "complete");
    };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);

  const update = (next: AppMode) => {
    window.localStorage.setItem(KEY, next);
    setMode(next);
    window.dispatchEvent(new Event(EVENT));
  };

  // El modo terapeuta manual se retiró del menú; solo el rol Terapeuta limita las fichas.
  const therapistMode = role === "THERAPIST";
  return { mode, setMode: update, therapistMode, schoolMode: therapistMode };
}