"use client";
import { useRef } from "react";
import { ClipboardPaste, File, FileText, FolderOpen, Image as ImageIcon, ShieldCheck, Type } from "lucide-react";
import { PasteZone } from "./PasteZone";

const TYPES = [
  { I: ImageIcon, t: "Images", d: "Zoom, plein écran, redimension" },
  { I: Type, t: "Texte", d: "Compteur, JSON formaté, couleurs" },
  { I: FileText, t: "Word et web", d: "Mise en forme conservée" },
  { I: File, t: "Fichiers", d: "PDF, vidéo, audio, texte" },
];

export function EmptyState({ mac, onPaste, onFiles }: { mac: boolean; onPaste: () => void; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex-1 overflow-y-auto thin-scroll p-3 sm:p-4">
      <div className="min-h-full rounded-lg border-[1.5px] border-dashed border-border-strong flex flex-col items-center justify-center text-center px-5 py-10 sm:px-10 anim-in">
        <div className="flex items-center gap-2" aria-hidden="true">
          <span className="keycap h-14 min-w-[84px] px-4 text-lg">{mac ? "⌘" : "Ctrl"}</span>
          <span className="text-muted-foreground text-lg">+</span>
          <span className="keycap h-14 w-14 text-lg text-accent-foreground">V</span>
        </div>
        <h2 className="mt-7 text-3xl sm:text-[40px] font-semibold tracking-[-0.025em] leading-tight">Collez n&apos;importe quoi</h2>
        <p className="mt-2 text-base text-muted-foreground max-w-lg text-balance">Image, texte, contenu Word ou fichier : il s&apos;affiche ici, en grand.</p>

        <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <button onClick={onPaste} className="btn btn-primary h-11 px-5 text-[15px]">
            <ClipboardPaste className="w-[18px] h-[18px]" />Coller
          </button>
          <button onClick={() => input.current?.click()} className="btn btn-secondary h-11 px-5 text-[15px]">
            <FolderOpen className="w-[18px] h-[18px]" />Choisir un fichier
          </button>
          <input ref={input} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) onFiles(f); }} />
        </div>
        <PasteZone className="coarse-only mt-3 w-full max-w-sm" placeholder="Ou touchez ici, puis « Coller »" label="Zone de collage" />
        <p className="mt-4 text-sm text-muted-foreground hidden sm:block">ou glissez un fichier n&apos;importe où sur la page</p>

        <ul className="hidden sm:grid mt-10 w-full max-w-3xl grid-cols-2 lg:grid-cols-4 rounded-lg border border-border bg-card text-left overflow-hidden">
          {TYPES.map(({ I, t, d }, i) => (
            <li key={t} className={`flex items-start gap-3 p-4 border-border ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
              <I className="w-[18px] h-[18px] mt-0.5 shrink-0 text-foreground-2" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t}</span>
                <span className="block text-[13px] text-muted-foreground leading-snug mt-0.5">{d}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-[13px] text-muted-foreground inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0" />Rien ne quitte votre appareil.
        </p>
      </div>
    </div>
  );
}
