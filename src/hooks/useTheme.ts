"use client";
import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
/** Un seul thème de couleur (Cuivre) : seul le mode clair / sombre / système se règle. */
export type Theme = { mode: ThemeMode };

const DEFAULT: Theme = { mode: "system" };
const MODES: readonly ThemeMode[] = ["light", "dark", "system"];

/** Lit le réglage enregistré. Un ancien réglage (avec un « preset » de couleur) garde son mode ; le reste est ignoré. */
function read(): Theme {
  try {
    const s = JSON.parse(localStorage.getItem("ui_theme") || "{}");
    return { mode: MODES.includes(s?.mode) ? s.mode : DEFAULT.mode };
  } catch { return DEFAULT; }
}

function apply(t: Theme) {
  const dark = t.mode === "dark" || (t.mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Thème persistant (clé ui_theme), qui suit le réglage du système en direct en mode « Système ». */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(DEFAULT);

  useEffect(() => {
    const t = read();
    // Lecture unique au montage : localStorage n'existe pas pendant le rendu statique.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(t);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { const cur = read(); if (cur.mode === "system") apply(cur); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((patch: Partial<Theme>) => {
    setThemeState((prev) => {
      const next = { ...prev, ...patch };
      apply(next);
      try { localStorage.setItem("ui_theme", JSON.stringify(next)); } catch { /* stockage indisponible */ }
      return next;
    });
  }, []);

  return { theme, setTheme };
}
