"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Crop, Download, EyeOff, Highlighter, LoaderCircle, Redo2, Square, Type, Undo2, X, type LucideIcon } from "lucide-react";
import {
  arrowHead, cornerAt, dragCorner, inside, lineWidthFor, moveRect, pixelBlockFor, rectFrom, roundRect, textSizeFor,
  type Corner, type Doc, type Pt, type Rect, type Shape,
} from "@/lib/annotate";
import { downloadBlob } from "@/lib/actions";
import { fmtNum, stamp } from "@/lib/format";

type Tool = "crop" | "arrow" | "rect" | "mark" | "pixel" | "text";
const TOOLS: { id: Tool; label: string; key: string; I: LucideIcon; hint: string }[] = [
  { id: "crop", label: "Rogner", key: "C", I: Crop, hint: "Glissez pour choisir la zone à garder" },
  { id: "arrow", label: "Flèche", key: "F", I: ArrowUpRight, hint: "Glissez pour tracer une flèche" },
  { id: "rect", label: "Rectangle", key: "R", I: Square, hint: "Glissez pour encadrer" },
  { id: "mark", label: "Surligner", key: "S", I: Highlighter, hint: "Glissez sur ce qui doit ressortir" },
  { id: "pixel", label: "Masquer", key: "M", I: EyeOff, hint: "Glissez sur ce qu'il faut cacher : nom, courriel, numéro…" },
  { id: "text", label: "Texte", key: "T", I: Type, hint: "Cliquez où écrire, puis Entrée" },
];
const COLORS = [
  { c: "#E5484D", n: "Rouge" }, { c: "#F5B800", n: "Jaune" }, { c: "#2F7FE0", n: "Bleu" }, { c: "#1C1714", n: "Noir" }, { c: "#FFFFFF", n: "Blanc" },
];
const isLight = (c: string) => c === "#FFFFFF" || c === "#F5B800";
const haloOf = (c: string) => (isLight(c) ? "rgba(0,0,0,.4)" : "rgba(255,255,255,.9)");
const FONT = (px: number) => `600 ${px}px "Inter Variable", Inter, system-ui, sans-serif`;

/** Dessine une annotation (coordonnées de l'image). « source » sert à pixeliser ce qui est déjà dessiné. */
function drawShape(g: CanvasRenderingContext2D, s: Shape, W: number, H: number, source: HTMLCanvasElement | null) {
  const lw = lineWidthFor(W, H);
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  if (s.t === "arrow") {
    const size = lw * 4.5, len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1;
    const k = Math.max(0, (len - size * 0.7) / len);
    const ex = s.x1 + (s.x2 - s.x1) * k, ey = s.y1 + (s.y2 - s.y1) * k;
    const [tip, a, b] = arrowHead(s.x1, s.y1, s.x2, s.y2, size);
    const head = () => { g.beginPath(); g.moveTo(tip.x, tip.y); g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); g.closePath(); };
    // Halo contrasté d'abord : la flèche reste visible sur n'importe quel fond
    g.strokeStyle = haloOf(s.c); g.lineWidth = lw * 2;
    g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(ex, ey); g.stroke();
    head(); g.lineWidth = lw; g.stroke();
    g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = lw;
    g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(ex, ey); g.stroke();
    head(); g.fill();
  } else if (s.t === "rect") {
    g.strokeStyle = haloOf(s.c); g.lineWidth = lw * 2;
    g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, lw); g.stroke();
    g.strokeStyle = s.c; g.lineWidth = lw; g.stroke();
  } else if (s.t === "mark") {
    g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.45; g.fillStyle = s.c;
    g.fillRect(s.x, s.y, s.w, s.h);
  } else if (s.t === "pixel" && source && s.w >= 1 && s.h >= 1) {
    const block = pixelBlockFor(W, H, s);
    const tw = Math.max(1, Math.ceil(s.w / block)), th = Math.max(1, Math.ceil(s.h / block));
    const tmp = document.createElement("canvas"); tmp.width = tw; tmp.height = th;
    const tg = tmp.getContext("2d")!; tg.imageSmoothingQuality = "high";
    tg.drawImage(source, s.x, s.y, s.w, s.h, 0, 0, tw, th);
    g.imageSmoothingEnabled = false;
    g.drawImage(tmp, 0, 0, tw, th, s.x, s.y, s.w, s.h);
  } else if (s.t === "text") {
    const size = textSizeFor(W, H);
    g.font = FONT(size); g.textBaseline = "top";
    g.strokeStyle = haloOf(s.c); g.lineWidth = size * 0.18; g.strokeText(s.s, s.x, s.y);
    g.fillStyle = s.c; g.fillText(s.s, s.x, s.y);
  }
  g.restore();
}

type Gesture =
  | { kind: "draw"; p0: Pt }
  | { kind: "newcrop"; p0: Pt }
  | { kind: "corner"; corner: Corner; start: Rect }
  | { kind: "move"; start: Rect; p0: Pt };

type Props = {
  src: Blob;
  onClose: () => void;
  /** L'image finale (PNG), ses dimensions, et si elle a déjà été recopiée. */
  onDone: (blob: Blob, w: number, h: number, copied: boolean) => Promise<void>;
  toast: (msg: string, type?: "success" | "error" | "info") => void;
};

/** Éditeur plein écran : rogner, flèche, rectangle, surligner, masquer, texte. L'original n'est jamais modifié. */
export function ImageEditor({ src, onClose, onDone, toast }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const work = useRef<HTMLCanvasElement | null>(null); // image + annotations, en pleine résolution
  const bmp = useRef<ImageBitmap | null>(null);
  const view = useRef({ s: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0 });
  const gesture = useRef<Gesture | null>(null);
  const draftShape = useRef<Shape | null>(null);
  const draftCrop = useRef<Rect | null>(null);

  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [hist, setHist] = useState<{ list: Doc[]; i: number }>({ list: [{ shapes: [], crop: null }], i: 0 });
  const [tool, setTool] = useState<Tool>("arrow");
  const [pen, setPen] = useState(COLORS[0].c);
  const [marker, setMarker] = useState(COLORS[1].c);
  const [typing, setTyping] = useState<{ x: number; y: number; value: string } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState<null | "done" | "save">(null);
  const [vp, setVp] = useState({ s: 1, ox: 0, oy: 0 }); // copie de la vue pour placer le champ de texte
  const typingRef = useRef<{ x: number; y: number; value: string } | null>(null);
  useLayoutEffect(() => { typingRef.current = typing; }, [typing]);
  const textField = useRef<HTMLInputElement>(null);
  const typingOpen = !!typing;
  useEffect(() => { if (typingOpen) requestAnimationFrame(() => textField.current?.focus()); }, [typingOpen]);

  const doc = hist.list[hist.i];
  const dirty = hist.i > 0;
  const color = tool === "mark" ? marker : pen;
  const live = useRef({ doc, tool });
  useLayoutEffect(() => { live.current = { doc, tool }; });

  // À la fermeture, le focus revient là où il était (le bouton « Modifier »)
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; return () => prev?.focus?.(); }, []);

  /* ---------- Chargement ---------- */
  useEffect(() => {
    let on = true;
    createImageBitmap(src).then((b) => {
      if (!on) { b.close(); return; }
      bmp.current = b;
      const c = document.createElement("canvas"); c.width = b.width; c.height = b.height;
      work.current = c;
      setSize({ W: b.width, H: b.height });
    }).catch(() => on && setFailed(true));
    root.current?.focus();
    return () => { on = false; bmp.current?.close(); bmp.current = null; };
  }, [src]);

  /* ---------- Dessin ---------- */
  const draw = useCallback(() => {
    const c = cv.current, w = work.current;
    if (!c || !w) return;
    const { s, ox, oy, dpr, cw, ch } = view.current;
    const W = w.width, H = w.height;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cw, ch);
    g.imageSmoothingQuality = "high";
    g.drawImage(w, ox, oy, W * s, H * s);

    // Annotation en cours
    const d = draftShape.current;
    if (d) {
      g.save();
      g.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
      if (d.t === "pixel") {
        g.fillStyle = "rgba(28,23,20,.35)"; g.fillRect(d.x, d.y, d.w, d.h);
        g.setLineDash([6 / s, 4 / s]); g.lineWidth = 1.5 / s; g.strokeStyle = "#fff"; g.strokeRect(d.x, d.y, d.w, d.h);
      } else drawShape(g, d, W, H, null);
      g.restore();
    }

    // Rognage : l'extérieur est assombri, poignées visibles avec l'outil Rogner
    const { doc: cur, tool: t } = live.current;
    const crop = draftCrop.current ?? cur.crop;
    if (crop) {
      const x = ox + crop.x * s, y = oy + crop.y * s, rw = crop.w * s, rh = crop.h * s;
      g.fillStyle = t === "crop" ? "rgba(12,9,7,.6)" : "rgba(12,9,7,.72)";
      g.beginPath(); g.rect(ox, oy, W * s, H * s); g.rect(x, y, rw, rh); g.fill("evenodd");
      g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(x, y, rw, rh);
      if (t === "crop") {
        g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1;
        for (const [hx, hy] of [[x, y], [x + rw, y], [x, y + rh], [x + rw, y + rh]]) {
          g.beginPath(); g.roundRect(hx - 6, hy - 6, 12, 12, 3); g.fill(); g.stroke();
        }
        const label = `${fmtNum(Math.round(crop.w))} × ${fmtNum(Math.round(crop.h))}`;
        g.font = FONT(12); g.textBaseline = "middle";
        const tw = g.measureText(label).width + 14, ly = y > 30 ? y - 26 : y + 8;
        g.fillStyle = "rgba(12,9,7,.8)"; g.beginPath(); g.roundRect(x, ly, tw, 20, 5); g.fill();
        g.fillStyle = "#fff"; g.fillText(label, x + 7, ly + 10.5);
      }
    }
  }, []);

  const renderWork = useCallback((d: Doc) => {
    const c = work.current, b = bmp.current;
    if (!c || !b) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(b, 0, 0);
    for (const s of d.shapes) drawShape(g, s, c.width, c.height, c);
  }, []);

  useEffect(() => { if (size) { renderWork(doc); draw(); } }, [doc, size, renderWork, draw]);
  useEffect(() => { draw(); }, [tool, draw]);

  /* ---------- Mise à l'échelle ---------- */
  useEffect(() => {
    const el = box.current, c = cv.current;
    if (!el || !c || !size) return;
    const fit = () => {
      const cw = el.clientWidth, ch = el.clientHeight, dpr = window.devicePixelRatio || 1;
      const pad = 24, bottom = cw < 640 ? 136 : 88; // la barre d'outils flotte en bas (deux rangées sur téléphone)
      const s = Math.min((cw - pad * 2) / size.W, (ch - pad - bottom) / size.H, 3);
      view.current = { s, dpr, cw, ch, ox: (cw - size.W * s) / 2, oy: pad + (ch - pad - bottom - size.H * s) / 2 };
      c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
      draw();
      setVp({ s: view.current.s, ox: view.current.ox, oy: view.current.oy });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, draw]);

  /* ---------- Historique des modifications ---------- */
  const commit = useCallback((d: Doc) => setHist((h) => ({ list: [...h.list.slice(0, h.i + 1), d], i: h.i + 1 })), []);
  const undo = useCallback(() => setHist((h) => ({ ...h, i: Math.max(0, h.i - 1) })), []);
  const redo = useCallback(() => setHist((h) => ({ ...h, i: Math.min(h.list.length - 1, h.i + 1) })), []);

  /* ---------- Gestes ---------- */
  const toImg = (e: React.PointerEvent): Pt => {
    const r = cv.current!.getBoundingClientRect(), { s, ox, oy } = view.current;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  };

  const commitText = useCallback(() => {
    const t = typingRef.current;
    typingRef.current = null; // Entrée puis perte du focus : un seul ajout
    if (t && t.value.trim()) commit({ ...live.current.doc, shapes: [...live.current.doc.shapes, { t: "text", x: t.x, y: t.y, s: t.value.trim(), c: pen }] });
    setTyping(null);
  }, [commit, pen]);

  const onDown = (e: React.PointerEvent) => {
    if (!size) return;
    if (typing) { commitText(); return; }
    const p = toImg(e), { W, H } = size;
    const onImage = p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
    if (tool === "text") {
      // Sans ceci, le navigateur redonne le focus à l'éditeur juste après, et le champ se referme vide
      e.preventDefault();
      if (onImage) setTyping({ x: p.x, y: p.y - textSizeFor(W, H) * 0.1, value: "" });
      return;
    }
    cv.current!.setPointerCapture(e.pointerId);
    if (tool === "crop") {
      const cr = doc.crop, corner = cr && cornerAt(cr, p, 14 / view.current.s);
      gesture.current = corner && cr ? { kind: "corner", corner, start: cr } : cr && inside(cr, p) ? { kind: "move", start: cr, p0: p } : { kind: "newcrop", p0: p };
      return;
    }
    gesture.current = { kind: "draw", p0: p };
  };

  const shapeFor = (a: Pt, b: Pt): Shape => {
    const { W, H } = size!;
    const cl = (p: Pt) => ({ x: Math.min(W, Math.max(0, p.x)), y: Math.min(H, Math.max(0, p.y)) });
    if (tool === "arrow") { const A = cl(a), B = cl(b); return { t: "arrow", x1: A.x, y1: A.y, x2: B.x, y2: B.y, c: pen }; }
    const r = rectFrom(a, b, W, H);
    if (tool === "mark") return { t: "mark", ...r, c: marker };
    if (tool === "pixel") return { t: "pixel", ...r };
    return { t: "rect", ...r, c: pen };
  };

  const onMove = (e: React.PointerEvent) => {
    if (!size) return;
    const p = toImg(e), g = gesture.current, { W, H } = size;
    if (!g) {
      // Curseur adapté : poignée, déplacement, ou tracé
      let cur = tool === "text" ? "text" : "crosshair";
      if (tool === "crop" && doc.crop) {
        const corner = cornerAt(doc.crop, p, 14 / view.current.s);
        cur = corner ? (corner === "nw" || corner === "se" ? "nwse-resize" : "nesw-resize") : inside(doc.crop, p) ? "move" : "crosshair";
      }
      cv.current!.style.cursor = cur;
      return;
    }
    if (g.kind === "draw") draftShape.current = shapeFor(g.p0, p);
    else if (g.kind === "newcrop") draftCrop.current = rectFrom(g.p0, p, W, H);
    else if (g.kind === "corner") draftCrop.current = dragCorner(g.start, g.corner, p, W, H);
    else draftCrop.current = moveRect(g.start, p.x - g.p0.x, p.y - g.p0.y, W, H);
    draw();
  };

  const onUp = () => {
    const g = gesture.current, s = view.current.s;
    gesture.current = null;
    if (g?.kind === "draw" && draftShape.current) {
      const d = draftShape.current;
      const big = d.t === "arrow" ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) * s > 8 : d.t !== "text" && d.w * s > 4 && d.h * s > 4;
      if (big) commit({ ...doc, shapes: [...doc.shapes, d] });
    } else if (g && draftCrop.current && size) {
      const r = draftCrop.current;
      if (r.w * s > 8 && r.h * s > 8) commit({ ...doc, crop: roundRect(r, size.W, size.H) });
    }
    draftShape.current = null; draftCrop.current = null;
    draw();
  };

  /* ---------- Résultat ---------- */
  const out = useMemo(() => doc.crop ?? (size ? { x: 0, y: 0, w: size.W, h: size.H } : null), [doc.crop, size]);
  const exportBlob = useCallback((): Promise<Blob> => new Promise((res, rej) => {
    const c = work.current, r = live.current.doc.crop ?? (c ? { x: 0, y: 0, w: c.width, h: c.height } : null);
    if (!c || !r) return rej(new Error("export"));
    const o = document.createElement("canvas"); o.width = r.w; o.height = r.h;
    o.getContext("2d")!.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    o.toBlob((b) => (b ? res(b) : rej(new Error("export"))), "image/png");
  }), []);

  const finish = useCallback(async () => {
    if (busy || !out) return;
    setBusy("done");
    const blobP = exportBlob();
    let copied = false;
    // La copie part tout de suite, dans le clic : le navigateur ne l'accepterait plus après une attente
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blobP })]); copied = true; } catch { /* repli : bouton Recopier */ }
    try { await onDone(await blobP, out.w, out.h, copied); }
    catch { toast("L'image n'a pas pu être créée. Essayez de rogner une zone plus petite.", "error"); setBusy(null); }
  }, [busy, out, exportBlob, onDone, toast]);

  const save = async () => {
    if (busy) return;
    setBusy("save");
    try { const b = await exportBlob(); const name = `presse-vue-modifiee-${stamp()}.png`; downloadBlob(b, name); toast(`Enregistrement de « ${name} »`); }
    catch { toast("L'enregistrement a échoué.", "error"); }
    setBusy(null);
  };

  const requestClose = useCallback(() => (dirty ? setConfirmClose(true) : onClose()), [dirty, onClose]);

  /* ---------- Clavier ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return; // le champ de texte gère ses touches
      e.stopPropagation();
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && k === "y") { e.preventDefault(); redo(); return; }
      if (mod && e.key === "Enter") { e.preventDefault(); finish(); return; }
      if (e.key === "Escape") { e.preventDefault(); if (confirmClose) setConfirmClose(false); else requestClose(); return; }
      if (mod || e.altKey || confirmClose) return;
      const t = TOOLS.find((x) => x.key.toLowerCase() === k);
      if (t) { e.preventDefault(); setTool(t.id); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [undo, redo, finish, requestClose, confirmClose]);

  const hint = TOOLS.find((t) => t.id === tool)!.hint;
  const { s, ox, oy } = vp;

  return (
    <div ref={root} data-editor tabIndex={-1} role="dialog" aria-modal="true" aria-label="Modifier l'image"
      className="fixed inset-0 z-[80] flex flex-col bg-background outline-none anim-in" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="h-14 shrink-0 flex items-center gap-2 px-2 sm:px-3 border-b border-border">
        <button onClick={requestClose} className="btn btn-ghost btn-icon text-muted-foreground" aria-label="Fermer l'éditeur" title="Fermer (Échap)"><X className="w-5 h-5" /></button>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold tracking-tight leading-tight whitespace-nowrap max-sm:hidden">Modifier l&apos;image</p>
          {out && <p className="text-xs max-sm:text-[13px] text-muted-foreground tabular whitespace-nowrap">{fmtNum(out.w)} × {fmtNum(out.h)} px</p>}
        </div>
        <p className="hidden lg:block flex-1 text-center text-sm text-muted-foreground truncate px-4">{hint}</p>
        <div className="flex-1 lg:hidden" />
        <button onClick={undo} disabled={hist.i === 0} className="btn btn-ghost btn-icon" aria-label="Annuler" title="Annuler (Ctrl + Z)"><Undo2 className="w-[18px] h-[18px]" /></button>
        <button onClick={redo} disabled={hist.i >= hist.list.length - 1} className="btn btn-ghost btn-icon" aria-label="Rétablir" title="Rétablir (Ctrl + Y)"><Redo2 className="w-[18px] h-[18px]" /></button>
        <span className="w-px h-5 bg-border mx-1 max-sm:hidden" aria-hidden="true" />
        <button onClick={save} disabled={!size || !!busy} className="btn btn-secondary max-sm:w-10 max-sm:px-0" aria-label="Enregistrer" title="Enregistrer sur l'appareil">
          {busy === "save" ? <LoaderCircle className="w-4 h-4 spin" /> : <Download className="w-4 h-4" />}<span className="max-sm:hidden">Enregistrer</span>
        </button>
        <button onClick={finish} disabled={!size || !!busy} className="btn btn-primary" title="Ajouter à l'historique et recopier (Ctrl + Entrée)">
          {busy === "done" ? <LoaderCircle className="w-4 h-4 spin" /> : <Check className="w-4 h-4" />}Terminer
        </button>
      </div>

      <div ref={box} className="flex-1 min-h-0 relative checker overflow-hidden">
        {failed ? (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground p-6 text-center">Cette image n&apos;a pas pu être ouverte dans l&apos;éditeur.</p>
        ) : !size ? (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"><span className="inline-flex items-center gap-2"><LoaderCircle className="w-4 h-4 spin" />Ouverture de l&apos;image…</span></p>
        ) : null}
        <canvas ref={cv} className="absolute inset-0 w-full h-full touch-none" aria-label="Image à modifier"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />

        {typing && size && (
          <input ref={textField} value={typing.value} aria-label="Texte à ajouter sur l'image" placeholder="Votre texte"
            onChange={(e) => setTyping({ ...typing, value: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitText(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setTyping(null); } }}
            onBlur={commitText}
            className="absolute z-10 bg-transparent border border-dashed border-white/80 rounded-sm outline-none px-1 -mx-1 placeholder:text-white/60 min-w-24"
            style={{ left: ox + typing.x * s, top: oy + typing.y * s, font: FONT(textSizeFor(size.W, size.H) * s), color: pen, lineHeight: 1.15, textShadow: `0 0 3px ${haloOf(pen)}` }} />
        )}

        {/* Barre d'outils flottante, à portée du pouce sur téléphone */}
        <div className="absolute left-1/2 -translate-x-1/2 z-10 flex flex-wrap justify-center items-center gap-0.5 p-1 rounded-lg bg-card border border-border shadow-pop w-max max-w-[calc(100%-1rem)]"
          style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }} role="toolbar" aria-label="Outils">
          <div className="flex items-center gap-0.5">
          {TOOLS.map((t) => (
            <button key={t.id} onClick={() => setTool(t.id)} aria-pressed={tool === t.id} aria-label={t.label} title={`${t.label} (${t.key})`}
              className={`btn btn-ghost btn-icon shrink-0 ${tool === t.id ? "is-on" : ""}`}>
              <t.I className="w-[18px] h-[18px]" />
            </button>
          ))}
          </div>
          {(tool === "arrow" || tool === "rect" || tool === "mark" || tool === "text") && <>
            <span className="w-px h-5 bg-border mx-1 shrink-0 max-sm:hidden" aria-hidden="true" />
            <div className="flex items-center gap-0.5">
            {COLORS.map(({ c, n }) => (
              <button key={c} onClick={() => (tool === "mark" ? setMarker(c) : setPen(c))} aria-pressed={color === c} aria-label={`Couleur ${n.toLowerCase()}`} title={n}
                className="w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 shrink-0 rounded-md grid place-items-center hover:bg-hover">
                <span className={`w-5 h-5 rounded-full border border-border-strong ${color === c ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""}`} style={{ background: c }} />
              </button>
            ))}
            </div>
          </>}
          {tool === "crop" && doc.crop && <>
            <span className="w-px h-5 bg-border mx-1 shrink-0" aria-hidden="true" />
            <button onClick={() => commit({ ...doc, crop: null })} className="btn btn-ghost shrink-0 text-[13px]">Retirer le rognage</button>
          </>}
        </div>

        {confirmClose && (
          <div className="absolute inset-0 z-20 bg-overlay grid place-items-center p-4 anim-in">
            <div role="alertdialog" aria-label="Quitter sans garder les modifications ?" className="bg-card border border-border rounded-lg shadow-pop p-5 w-full max-w-sm anim-pop">
              <h3 className="text-base font-semibold">Quitter sans garder les modifications ?</h3>
              <p className="mt-1 text-sm text-muted-foreground">L&apos;image d&apos;origine reste intacte dans l&apos;historique.</p>
              <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button autoFocus onClick={() => setConfirmClose(false)} className="btn btn-secondary">Continuer à modifier</button>
                <button onClick={onClose} className="btn btn-danger">Quitter</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
