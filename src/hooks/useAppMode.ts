import { useEffect, useState } from "react";

export type AppMode = "complete" | "school";
const KEY = "teacoge-app-mode";
const EVENT = "teacoge-mode-change";

export function useAppMode() {
  const [mode, setMode] = useState<AppMode>("complete");

  useEffect(() => {
    const read = () => setMode(window.localStorage.getItem(KEY) === "school" ? "school" : "complete");
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);

  const update = (next: AppMode) => {
    window.localStorage.setItem(KEY, next);
    setMode(next);
    window.dispatchEvent(new Event(EVENT));
  };

  return { mode, setMode: update, schoolMode: mode === "school" };
}