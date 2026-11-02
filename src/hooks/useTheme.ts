import { useEffect } from "react";

/** La app funciona siempre en modo claro. */
export function useTheme() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-light");
    root.classList.remove("dark");
    root.style.colorScheme = "light";
    try {
      window.localStorage.removeItem("abalog-theme");
    } catch {
      /* ignore */
    }
  }, []);
  return { theme: "light" as const };
}
