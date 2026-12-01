"use client";
import { memo } from "react";
import { ClipboardPaste, File, FileArchive, FileCode, FileSpreadsheet, FileText, Film, Image as ImageIcon, Music, Pin, RefreshCw, Search, Trash2, TriangleAlert, Type, X } from "lucide-react";
import type { HistStatus, Item } from "@/lib/types";
import { dayGroup, fileTypeLabel, fmtAgo, fmtBytes, isSpreadsheet, isTextFile, kindLabelFor, titleOf } from "@/lib/format";
import { urlFor } from "@/lib/objectUrls";
import { PasteZone } from "./PasteZone";

/** Icône du type d'élément (les fichiers ont une icône selon leur type MIME). */
export function KindIcon({ it, className }: { it: Item; className?: string }) {
  const m = it.mime || "";
  if (it.kind === "image") return <ImageIcon className={className} />;
  if (it.kind === "text") return <Type className={className} />;
  if (it.kind === "html" || m.includes("pdf")) return <FileText className={className} />;
  if (m.startsWith("video/")) return <Film className={className} />;
  if (m.startsWith("audio/")) return <Music className={className} />;
  if (/zip|rar|7z|tar|gzip/.test(m)) return <FileArchive className={className} />;
  if (isSpreadsheet(m, it.name || "") || /\.(xlsx?|ods|csv)$/i.test(it.name || "")) return <FileSpreadsheet className={className} />;
  if (isTextFile(m, it.name || "")) return <FileCode className={className} />;
  return <File className={className} />;
}

/** Image sans nom : son poids (le type est dans le titre). Fichier : son type lisible. */
const metaShort = (it: Item) => (it.kind === "image" ? fmtBytes(it.size) : it.kind === "file" ? fileTypeLabel(it.mime, it.name || "") : "");

function thumbSrc(it: Item): string | null {
  if (it.thumb) return urlFor(it.thumb);
  if (it.kind === "image" && it.blob) return urlFor(it.blob);
  if (it.kind === "html" && it.image) return urlFor(it.image);
  if (it.kind === "file" && it.blob && (it.mime || "").startsWith("image/")) return urlFor(it.blob);
  return null;
}

function Thumb({ it, size }: { it: Item; size: string }) {
  const src = thumbSrc(it);
  if (src) {
    return (
      <div className={`${size} rounded-sm overflow-hidden checker shrink-0 border border-border`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- URL blob locale, next/image n'apporte rien ici */}
        <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
      </div>
    );
  }
  return (
    <div className={`${size} rounded-sm shrink-0 flex items-center justify-center bg-soft border border-border text-foreground-2`}>
      <KindIcon it={it} className="w-[18px] h-[18px]" />
    </div>
  );
}

/* memo : changer la sélection ne re-rend que les deux lignes concernées */
const Row = memo(function Row({ it, active, onSelect }: { it: Item; active: boolean; onSelect: (id: string) => void; tick: number }) {
  return (
    <button onClick={() => onSelect(it.id)} aria-current={active || undefined}
      className={`relative w-full text-left flex items-center gap-3 px-2 py-1.5 rounded-md transition-colors ${active ? "bg-accent" : "hover:bg-hover"}`}>
      {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] -ml-2 rounded-r-full bg-primary" aria-hidden="true" />}
      <Thumb it={it} size="w-10 h-10" />
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-medium truncate ${active ? "text-accent-foreground" : ""}`}>{titleOf(it)}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5 min-w-0">
          {it.pinned && <Pin className="w-3 h-3 shrink-0 text-accent-foreground" aria-label="Épinglé" />}
          <span className="truncate">{[kindLabelFor(it) || metaShort(it), fmtAgo(it.createdAt)].filter(Boolean).join(" · ")}</span>
        </span>
      </span>
    </button>
  );
});

const Chip = memo(function Chip({ it, active, onSelect }: { it: Item; active: boolean; onSelect: (id: string) => void }) {
  return (
    <button onClick={() => onSelect(it.id)} aria-label={titleOf(it)} aria-current={active || undefined} data-id={it.id}
      className={`shrink-0 rounded-md p-[3px] border-2 transition-colors ${active ? "border-primary" : "border-transparent"}`}>
      <Thumb it={it} size="w-12 h-12" />
    </button>
  );
});

type Props = { items: Item[]; activeId: string | null; status: HistStatus; tick: number; onSelect: (id: string) => void; onClear: () => void; onRetry: () => void };
type PanelProps = Props & { total: number; query: string; setQuery: (q: string) => void };

export function HistoryPanel({ items, total, query, setQuery, activeId, status, tick, onSelect, onClear, onRetry }: PanelProps) {
  let last = "";
  return (
    <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-border bg-background-2" aria-label="Historique">
      <div className="h-12 shrink-0 pl-4 pr-2 flex items-center gap-2">
        <span className="text-sm font-semibold">Historique</span>
        {total > 0 && <span className="tabular text-xs text-muted-foreground">{query ? `${items.length} sur ${total}` : total}</span>}
        <div className="flex-1" />
        {total > 0 && (
          <button onClick={onClear} title="Vider l'historique" aria-label="Vider l'historique" className="btn btn-ghost btn-icon h-8 w-8 text-muted-foreground hover:text-danger">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      {total > 0 && (
        <div className="px-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Rechercher dans l&apos;historique</span>
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input id="hist-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher"
              onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); if (query) setQuery(""); else e.currentTarget.blur(); } }}
              className="num w-full h-9 rounded-md pl-8 pr-8 text-sm [&::-webkit-search-cancel-button]:hidden" />
            {query ? (
              <button onClick={() => setQuery("")} aria-label="Effacer la recherche" className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-sm grid place-items-center text-muted-foreground hover:text-foreground hover:bg-hover">
                <X className="w-3.5 h-3.5" />
              </button>
            ) : <span className="kbd absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">/</span>}
          </label>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-2 pb-3">
        {status === "loading" ? (
          Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-2 py-1.5">
              <div className="skel w-10 h-10 rounded-sm" />
              <div className="flex-1 space-y-2"><div className="skel h-3 rounded-full w-3/4" /><div className="skel h-2.5 rounded-full w-1/3" /></div>
            </div>
          ))
        ) : status === "error" && !items.length ? (
          <div className="m-2 p-4 rounded-md border border-border bg-card">
            <div className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="w-4 h-4 text-warn" />Historique indisponible</div>
            <p className="mt-1.5 text-[13px] text-muted-foreground leading-snug">Vous pouvez coller quand même : les éléments resteront jusqu&apos;à la fermeture de la page.</p>
            <button onClick={onRetry} className="btn btn-secondary h-9 mt-3 text-[13px]"><RefreshCw className="w-3.5 h-3.5" />Réessayer</button>
          </div>
        ) : !items.length && query ? (
          <div className="px-2 py-3">
            <p className="text-[13px] text-muted-foreground">Aucun résultat pour « {query} ».</p>
            <button onClick={() => setQuery("")} className="btn btn-secondary h-8 mt-2 text-[13px]">Effacer la recherche</button>
          </div>
        ) : !items.length ? (
          <p className="px-2 py-3 text-[13px] text-muted-foreground leading-relaxed">Ce que vous collez s&apos;ajoute ici. Les 60 derniers éléments sont gardés sur cet appareil.</p>
        ) : (
          items.map((it) => {
            const g = it.pinned ? "Épinglés" : dayGroup(it.createdAt), head = g !== last;
            last = g;
            return (
              <div key={it.id}>
                {head && <p className="px-2 pt-3 pb-1.5 text-xs font-medium text-muted-foreground first:pt-1">{g}</p>}
                <Row it={it} active={it.id === activeId} onSelect={onSelect} tick={tick} />
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

export function HistoryStrip({ items, activeId, status, onSelect }: Pick<Props, "items" | "activeId" | "status" | "onSelect">) {
  if (status !== "loading" && !items.length) return null;
  return (
    <div id="histStrip" className="lg:hidden shrink-0 scroll-x flex items-center gap-1 px-3 py-2 border-b border-border">
      <PasteZone className="coarse-only w-[54px] h-[54px] shrink-0 rounded-md field-zone" label="Zone de collage : touchez puis choisissez Coller">
        <ClipboardPaste className="w-5 h-5 absolute pointer-events-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-accent-foreground" />
      </PasteZone>
      {status === "loading"
        ? Array.from({ length: 5 }, (_, i) => <div key={i} className="skel w-12 h-12 m-[5px] rounded-sm shrink-0" />)
        : items.map((it) => <Chip key={it.id} it={it} active={it.id === activeId} onSelect={onSelect} />)}
    </div>
  );
}
