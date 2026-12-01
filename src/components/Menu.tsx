"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

export type MenuEntry = { label: string; hint?: string; I?: LucideIcon; onSelect: () => void } | { section: string };

/** Menu déroulant : flèches pour se déplacer, Échap pour fermer, clic à l'extérieur aussi. */
export function Menu({ label, I, entries, className = "" }: { label: string; I: LucideIcon; entries: MenuEntry[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || [])];
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      const list = items(), i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.current?.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
      else if (e.key === "Tab") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    root.current?.addEventListener("keydown", onKey);
    const r = root.current;
    return () => { document.removeEventListener("pointerdown", onDown); r?.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={root} className={`relative ${className}`}>
      <button ref={btn} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
        className={`btn btn-ghost h-9 pointer-coarse:h-11 px-2.5 text-[13px] ${open ? "is-on" : ""}`}>
        <I className="w-[18px] h-[18px]" /><span className="max-sm:sr-only">{label}</span><ChevronDown className="w-3.5 h-3.5 -ml-0.5 opacity-70" />
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label}
          className="absolute right-0 max-sm:right-auto max-sm:left-0 top-full mt-1.5 z-50 min-w-64 rounded-md bg-card border border-border shadow-pop p-1 anim-pop origin-top-right">
          {entries.map((e, i) => "section" in e ? (
            <p key={i} className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground first:pt-1">{e.section}</p>
          ) : (
            <button key={i} role="menuitem" tabIndex={-1} onClick={() => { setOpen(false); e.onSelect(); }}
              className="w-full flex items-center gap-2.5 px-2.5 h-9 pointer-coarse:h-11 rounded-sm text-left text-sm hover:bg-hover focus:bg-hover focus:outline-none">
              {e.I && <e.I className="w-4 h-4 text-foreground-2 shrink-0" />}
              <span className="flex-1 whitespace-nowrap">{e.label}</span>
              {e.hint && <span className="text-xs text-muted-foreground">{e.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
