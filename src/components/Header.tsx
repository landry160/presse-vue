"use client";
import { ClipboardPaste, MonitorDown, Monitor, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "@/hooks/useTheme";

const MODES = [
  { id: "system", label: "Thème automatique", I: Monitor },
  { id: "light", label: "Thème clair", I: Sun },
  { id: "dark", label: "Thème sombre", I: Moon },
] as const;

export function Header({ showPaste, mac, onPaste, mode, setMode, onInstall }: {
  showPaste: boolean; mac: boolean; onPaste: () => void; mode: ThemeMode; setMode: (m: ThemeMode) => void; onInstall?: () => void;
}) {
  const idx = Math.max(0, MODES.findIndex((m) => m.id === mode));
  const current = MODES[idx], next = MODES[(idx + 1) % MODES.length];
  return (
    <header className="shrink-0 border-b border-border bg-background safe-x" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="h-14 flex items-center gap-3 lg:px-2">
        <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0" aria-hidden="true">
          <ClipboardPaste className="w-[18px] h-[18px]" strokeWidth={2} />
        </div>
        <h1 className="text-[15px] font-semibold tracking-tight">Presse-Vue</h1>
        <span className="hidden md:inline text-sm text-muted-foreground border-l border-border pl-3 ml-0.5">Visionneuse de presse-papiers</span>
        <div className="flex-1" />
        {onInstall && (
          <button onClick={onInstall} className="btn btn-ghost max-sm:w-10 max-sm:px-0" title="Installer Presse-Vue sur cet appareil" aria-label="Installer l'application">
            <MonitorDown className="w-[18px] h-[18px]" /><span className="max-sm:hidden">Installer</span>
          </button>
        )}
        {/* Téléphone : un seul bouton qui fait défiler Auto → Clair → Sombre */}
        <button className="sm:hidden btn btn-ghost btn-icon text-foreground-2" onClick={() => setMode(next.id)}
          aria-label={`${current.label} : passer au ${next.label.toLowerCase()}`} title={current.label}>
          <current.I className="w-[18px] h-[18px]" />
        </button>
        <div className="hidden sm:flex items-center p-0.5 rounded-md bg-soft border border-border" role="radiogroup" aria-label="Thème">
          {MODES.map(({ id, label, I }) => (
            <button key={id} role="radio" aria-checked={mode === id} aria-label={label} title={label} onClick={() => setMode(id)}
              className={`w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-sm flex items-center justify-center transition-colors ${mode === id ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"}`}>
              <I className="w-4 h-4" />
            </button>
          ))}
        </div>
        {showPaste && (
          <button onClick={onPaste} className="btn btn-primary" aria-label="Coller depuis le presse-papiers">
            <ClipboardPaste className="w-4 h-4" />
            <span className="hidden sm:inline">Coller</span>
            <span className="kbd hidden lg:inline-flex">{mac ? "⌘ V" : "Ctrl V"}</span>
          </button>
        )}
      </div>
    </header>
  );
}
