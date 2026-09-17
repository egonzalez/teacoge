import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "abalog-theme";

function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("theme-light", theme === "light");
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    const next: Theme = stored === "light" || stored === "dark" ? stored : "dark";
    setTheme(next);
    apply(next);
  }, []);

  const update = useCallback((next: Theme) => {
    setTheme(next);
    window.localStorage.setItem(KEY, next);
    apply(next);
  }, []);

  const toggle = useCallback(() => update(theme === "dark" ? "light" : "dark"), [theme, update]);

  return { theme, setTheme: update, toggle };
}
