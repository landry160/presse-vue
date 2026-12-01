"use client";
import { useEffect, useRef } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { createViewer, type ViewerApi } from "@/lib/viewerEngine";

/**
 * Coquille React de la visionneuse : React pose le balisage une fois,
 * puis le moteur (viewerEngine) pilote tout le mouvement sans re-rendu.
 */
export function ImageStage({ src, w, h, apiRef }: { src: string; w: number; h: number; apiRef: React.RefObject<ViewerApi | null> }) {
  const stage = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null), frame = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null), zlabel = useRef<HTMLSpanElement>(null), fsClose = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const v = createViewer({ stage: stage.current!, img: img.current!, frame: frame.current!, tag: tag.current!, zlabel: zlabel.current!, fsClose: fsClose.current! }, w, h);
    apiRef.current = v.api;
    return () => { v.destroy(); apiRef.current = null; };
  }, [src, w, h, apiRef]);

  const zbtn = "btn btn-ghost btn-icon h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11";
  const tbtn = "btn btn-ghost h-9 pointer-coarse:h-11 px-2.5 text-[13px]";

  return (
    <div ref={stage} className="stage checker absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- URL blob locale transformée par le moteur */}
      <img key={src} ref={img} src={src} alt="Contenu collé" draggable={false} decoding="async" style={{ opacity: 0 }} />
      <div ref={frame} className="rz-frame">
        {(["nw", "ne", "sw", "se"] as const).map((d) => <span key={d} className="rz-h" data-h={d} aria-hidden="true" />)}
      </div>
      <div ref={tag} className="size-tag absolute left-3 top-3 z-10 rounded-sm bg-card border border-border shadow-card px-2.5 py-1.5 text-xs font-medium tabular" />
      <button ref={fsClose} className="hidden absolute right-4 z-10 w-11 h-11 rounded-md items-center justify-center bg-white/10 text-white hover:bg-white/20 transition-colors"
        style={{ top: "max(1rem, env(safe-area-inset-top))" }} aria-label="Quitter le plein écran">
        <X className="w-5 h-5" />
      </button>
      <div className="absolute left-1/2 -translate-x-1/2 z-10 rounded-md bg-card border border-border shadow-pop p-1 flex items-center gap-0.5"
        style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <button className={zbtn} aria-label="Dézoomer" onClick={(e) => { e.stopPropagation(); apiRef.current?.zoomCenter(1 / 1.4); }}><ZoomOut className="w-[18px] h-[18px]" /></button>
        <span ref={zlabel} className="tabular w-14 text-center text-[13px] font-medium">100 %</span>
        <button className={zbtn} aria-label="Zoomer" onClick={(e) => { e.stopPropagation(); apiRef.current?.zoomCenter(1.4); }}><ZoomIn className="w-[18px] h-[18px]" /></button>
        <span className="w-px h-5 bg-border mx-1" />
        <button className={tbtn} title="Ajuster à l'écran (0)" onClick={(e) => { e.stopPropagation(); apiRef.current?.fit(); }}>Ajuster</button>
        <button className={tbtn} title="Taille réelle (1)" onClick={(e) => { e.stopPropagation(); apiRef.current?.one(); }}>1:1</button>
      </div>
    </div>
  );
}
