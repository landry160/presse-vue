"use client";
import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";

function read(): ThemeMode {
  try {
    const m = JSON.parse(localStorage.getItem("ui_theme") || "{}").mode;
    return m === "light" || m === "dark" ? m : "system";
  } catch { return "system"; }
}

function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Thème persistant (clé ui_theme), qui suit le réglage du système en direct en mode « Auto ». */
export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    // Lecture unique au montage : localStorage n'existe pas pendant le rendu statique.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModeState(read());
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { if (read() === "system") apply("system"); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    apply(next);
    try { localStorage.setItem("ui_theme", JSON.stringify({ mode: next })); } catch { /* stockage indisponible */ }
  }, []);

  return { mode, setMode };
}
