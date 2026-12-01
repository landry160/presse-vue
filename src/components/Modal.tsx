"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Fenêtre : panneau centré sur ordinateur, feuille qui monte du bas sur téléphone. */
export function Modal({ onClose, children, label, width = "sm:max-w-md" }: { onClose: () => void; children: React.ReactNode; label: string; width?: string }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => prev?.focus?.();
  }, []);
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-overlay anim-in"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
        className={`w-full ${width} bg-card border border-border shadow-pop rounded-t-lg sm:rounded-lg p-5 sm:p-6 anim-sheet safe-b max-h-[92dvh] overflow-y-auto thin-scroll`}>
        {children}
      </div>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="btn btn-ghost btn-icon h-9 w-9 -mr-1.5 -mt-1 shrink-0 text-muted-foreground" aria-label="Fermer">
      <X className="w-[18px] h-[18px]" />
    </button>
  );
}
