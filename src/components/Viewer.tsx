"use client";
import { AArrowDown, AArrowUp, Braces, Code, Copy, Download, ExternalLink, Eye, Image as ImageIcon, Maximize2, Scaling, Trash2, Type, type LucideIcon } from "lucide-react";
import type { HtmlView, Item } from "@/lib/types";
import { KIND, fmtAgo, kindLabelFor, isColor, isUrl, jsonOf, metaOf, prettyJson, titleOf } from "@/lib/format";
import { urlFor } from "@/lib/objectUrls";
import type { ViewerApi } from "@/lib/viewerEngine";
import { KindIcon } from "./History";
import { ImageStage } from "./ImageStage";
import { FileView, HtmlPreview, SourceView, TextView } from "./ContentViews";

type Props = {
  it: Item;
  view: HtmlView; setView: (v: HtmlView) => void;
  textSize: number; setTextSize: (n: number) => void;
  jsonPretty: boolean; setJsonPretty: (b: boolean) => void;
  apiRef: React.RefObject<ViewerApi | null>;
  onCopy: () => void; onDownload: () => void; onDelete: () => void; onResize: () => void;
};

/** Outil contextuel : icône seule, libellé en infobulle (et visible sur très grand écran). */
function Tool({ I, label, onClick, on, kbd }: { I: LucideIcon; label: string; onClick: () => void; on?: boolean; kbd?: string }) {
  return (
    <button onClick={onClick} aria-label={label} title={kbd ? `${label} (${kbd})` : label} aria-pressed={on}
      className={`btn btn-ghost h-9 pointer-coarse:h-11 min-w-9 px-2 2xl:px-2.5 ${on ? "is-on" : ""}`}>
      <I className="w-[18px] h-[18px]" /><span className="hidden 2xl:inline text-[13px]">{label}</span>
    </button>
  );
}

const VIEWS: { id: HtmlView; label: string; I: LucideIcon }[] = [
  { id: "preview", label: "Aperçu", I: Eye },
  { id: "image", label: "Image", I: ImageIcon },
  { id: "text", label: "Texte", I: Type },
  { id: "source", label: "Code", I: Code },
];

export function Viewer({ it, view, setView, textSize, setTextSize, jsonPretty, setJsonPretty, apiRef, onCopy, onDownload, onDelete, onResize }: Props) {
  const text = it.text || "";
  const json = it.kind === "text" && jsonOf(text) != null;
  const url = it.kind === "text" && isUrl(text) ? text.trim() : null;
  const color = it.kind === "text" && isColor(text) ? text.trim() : null;
  const imageView = it.kind === "image" || (it.kind === "html" && view === "image" && !!it.image);
  const textView = it.kind === "text" || (it.kind === "html" && view === "text");
  const hasTools = textView || json || !!url || imageView;

  let content: React.ReactNode;
  if (imageView) {
    const blob = it.kind === "image" ? it.blob! : it.image!;
    content = <ImageStage src={urlFor(blob)} w={(it.kind === "image" ? it.w : it.iw) || 1} h={(it.kind === "image" ? it.h : it.ih) || 1} apiRef={apiRef} />;
  } else if (textView) {
    content = <TextView text={jsonPretty && it.kind === "text" ? prettyJson(text) : text || "(aucun texte brut — voir l'aperçu)"} size={textSize} color={color} />;
  } else if (it.kind === "html" && view === "source") {
    content = <SourceView html={it.html || ""} />;
  } else if (it.kind === "html") {
    content = <HtmlPreview html={it.html || ""} hasImage={!!it.image} />;
  } else {
    content = <FileView it={it} textSize={textSize} />;
  }

  return (
    <>
      <div className="shrink-0 px-3 sm:px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border">
        <div className="flex items-center gap-3 min-w-0 flex-1 basis-60">
          <div className="w-9 h-9 rounded-md bg-soft border border-border flex items-center justify-center shrink-0 text-foreground-2" title={KIND[it.kind].label}>
            <KindIcon it={it} className="w-[18px] h-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold tracking-tight truncate">{titleOf(it)}</p>
            <p className="tabular text-xs text-muted-foreground truncate">{[kindLabelFor(it), metaOf(it), fmtAgo(it.createdAt)].filter(Boolean).join(" · ")}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-wrap max-sm:w-full">
          {it.kind === "html" && (
            <div className="flex p-0.5 rounded-md bg-soft border border-border mr-1" role="tablist" aria-label="Vue du contenu">
              {VIEWS.filter((v) => v.id !== "image" || it.image).map(({ id, label, I }) => (
                <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}
                  className={`h-8 pointer-coarse:h-10 px-2.5 rounded-sm inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors ${view === id ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"}`}>
                  <I className="w-4 h-4" /><span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          )}
          {textView && <>
            <Tool I={AArrowDown} label="Texte plus petit" onClick={() => setTextSize(Math.max(10, textSize - 2))} />
            <Tool I={AArrowUp} label="Texte plus grand" onClick={() => setTextSize(Math.min(48, textSize + 2))} />
          </>}
          {json && <Tool I={Braces} label="Formater le JSON" on={jsonPretty} onClick={() => setJsonPretty(!jsonPretty)} />}
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost h-9 px-2.5 text-[13px]">
              <ExternalLink className="w-[18px] h-[18px]" />Ouvrir le lien
            </a>
          )}
          {imageView && <>
            <Tool I={Scaling} label="Redimensionner" kbd="R" onClick={onResize} />
            <Tool I={Maximize2} label="Plein écran" kbd="F" onClick={() => apiRef.current?.toggleFs()} />
          </>}
          {hasTools && <span className="w-px h-5 bg-border mx-1.5" aria-hidden="true" />}
          {it.kind !== "file" && (
            <button onClick={onCopy} className="btn btn-secondary h-9 pointer-coarse:h-11 px-3 text-[13px]" title="Recopier dans le presse-papiers">
              <Copy className="w-4 h-4" />Recopier
            </button>
          )}
          <button onClick={onDownload} className="btn btn-secondary h-9 pointer-coarse:h-11 px-3 text-[13px]" aria-label="Enregistrer" title="Enregistrer sur l'appareil">
            <Download className="w-4 h-4" /><span className="max-sm:hidden">Enregistrer</span>
          </button>
          <button onClick={onDelete} className="btn btn-ghost btn-icon h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 text-muted-foreground hover:text-danger max-sm:ml-auto" aria-label="Supprimer" title="Supprimer de l'historique">
            <Trash2 className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">{content}</div>
    </>
  );
}
