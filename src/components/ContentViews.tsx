"use client";
import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import type { Item } from "@/lib/types";
import { fmtBytes } from "@/lib/format";
import { urlFor } from "@/lib/objectUrls";
import { KindIcon } from "./History";

export function TextView({ text, size, color }: { text: string; size: number; color?: string | null }) {
  return (
    <>
      {color && (
        <div className="px-5 sm:px-8 pt-5">
          <div className="h-24 rounded-lg border border-border" style={{ background: color }} />
        </div>
      )}
      <pre className={`absolute ${color ? "top-32" : "top-0"} inset-x-0 bottom-0 overflow-auto thin-scroll p-5 sm:p-8 font-mono whitespace-pre-wrap break-words text-foreground`}
        style={{ fontSize: size, lineHeight: 1.6 }}>
        {text}
      </pre>
    </>
  );
}

export function SourceView({ html }: { html: string }) {
  return <pre className="absolute inset-0 overflow-auto thin-scroll p-5 sm:p-8 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all text-foreground-2">{html}</pre>;
}

const FRAME_CSS = `<base target="_blank"><style>html{background:#fff}body{font-family:Inter,Calibri,system-ui,sans-serif;color:#1C1714;padding:32px 40px;margin:0;font-size:16px;line-height:1.55}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #E2DAD2;padding:4px 8px}</style>`;

/** Aperçu du HTML collé dans une iframe isolée (aucun script ne s'exécute). */
export function HtmlPreview({ html, hasImage }: { html: string; hasImage: boolean }) {
  const local = /src=["']?file:/i.test(html);
  return (
    <div className="absolute inset-0 p-3 sm:p-5 flex flex-col gap-3">
      {local && (
        <div className="shrink-0 rounded-md border border-border bg-card px-3.5 py-2.5 text-[13px] text-foreground-2 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-accent-foreground" />
          Certaines images viennent de fichiers locaux de Word et ne peuvent pas s&apos;afficher ici.
          {hasImage && " Le rendu complet est dans l'onglet « Image »."}
        </div>
      )}
      <iframe sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={FRAME_CSS + html} title="Aperçu du contenu collé"
        className="flex-1 w-full rounded-md bg-white border border-border shadow-card" />
    </div>
  );
}

const TEXT_EXT = /\.(txt|md|csv|json|xml|ya?ml|log|ini|js|ts|py|cs|cpp|c|h|java|html|css|sql)$/i;

function FileText({ blob, size }: { blob: Blob; size: number }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => { let on = true; blob.text().then((t) => on && setText(t)); return () => { on = false; }; }, [blob]);
  return <TextView text={text ?? "Lecture du fichier…"} size={size} />;
}

export function FileView({ it, textSize }: { it: Item; textSize: number }) {
  const m = it.mime || "", blob = it.blob!, url = urlFor(blob);
  if (m.startsWith("video/")) return (
    <div className="absolute inset-0 p-4 flex items-center justify-center bg-[#0C0907]"><video src={url} controls className="max-w-full max-h-full rounded-md" /></div>
  );
  if (m.startsWith("audio/")) return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div className="rounded-lg border border-border bg-card shadow-card p-6 w-full max-w-lg"><p className="font-medium mb-4 truncate">{it.name}</p><audio src={url} controls className="w-full" /></div>
    </div>
  );
  if (m === "application/pdf") return <iframe src={url} className="absolute inset-0 w-full h-full" title="Aperçu PDF" />;
  if (m.startsWith("text/") || /json|xml|javascript|csv|markdown|yaml/.test(m) || TEXT_EXT.test(it.name || "")) {
    if ((it.size || 0) <= 5e6) return <FileText blob={blob} size={textSize} />;
  }
  return (
    <div className="absolute inset-0 overflow-y-auto flex items-center justify-center p-6">
      <div className="rounded-lg border border-border bg-card shadow-card p-8 w-full max-w-sm text-center">
        <div className="w-14 h-14 mx-auto rounded-lg bg-soft border border-border flex items-center justify-center text-foreground-2"><KindIcon it={it} className="w-6 h-6" /></div>
        <p className="mt-4 text-lg font-semibold tracking-tight break-words">{it.name}</p>
        <p className="mt-1 text-sm text-muted-foreground tabular">{fmtBytes(it.size)} · {m || "type inconnu"}</p>
        <p className="mt-4 text-sm text-foreground-2">{(it.size || 0) > 5e6 ? "Trop volumineux pour l'aperçu. Vous pouvez l'enregistrer." : "Pas d'aperçu pour ce type de fichier. Vous pouvez l'enregistrer."}</p>
      </div>
    </div>
  );
}
