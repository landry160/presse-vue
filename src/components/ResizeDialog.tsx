"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Download, Link, LoaderCircle, Plus, Unlink } from "lucide-react";
import { CloseButton, Modal } from "./Modal";
import { clamp, extFor, fmtBytes, fmtNum, stamp } from "@/lib/format";
import { MAX_SIDE, resizeBlob } from "@/lib/media";
import { copyImageBlob, downloadBlob } from "@/lib/actions";
import { fitUnder, Q_MAX } from "@/lib/compress";

type Props = {
  src: Blob; ow: number; oh: number; viewPct: number;
  onClose: () => void;
  onAdd: (blob: Blob, w: number, h: number, type: string) => Promise<void>;
  toast: (msg: string, type?: "success" | "error" | "info") => void;
};

const FORMATS = [
  { id: "image/png", label: "PNG", hint: "Sans perte : idéal pour les captures d'écran." },
  { id: "image/jpeg", label: "JPEG", hint: "Plus léger : idéal pour les photos." },
  { id: "image/webp", label: "WebP", hint: "Le plus léger, accepté par les sites récents." },
] as const;
const LIMITS = [null, 200e3, 500e3, 1e6, 2e6];
const limitLabel = (b: number | null) => (b == null ? "Aucun" : b >= 1e6 ? `${b / 1e6} Mo` : `${b / 1e3} Ko`);

type Result = { key: string; blob: Blob; w: number; h: number; fits: boolean; scaled: boolean };

/** Changer la vraie taille de l'image, son format et son poids, puis la recopier, l'enregistrer ou la garder. */
export function ResizeDialog({ src, ow, oh, viewPct, onClose, onAdd, toast }: Props) {
  const [w, setW] = useState(ow);
  const [h, setH] = useState(oh);
  const [lock, setLock] = useState(true);
  const [wTxt, setWTxt] = useState(String(ow));
  const [hTxt, setHTxt] = useState(String(oh));
  const [fmt, setFmt] = useState<string>(src.type === "image/jpeg" || src.type === "image/webp" ? src.type : "image/png");
  const [limit, setLimit] = useState<number | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [calc, setCalc] = useState(false);
  const [busy, setBusy] = useState<null | "copy" | "save" | "add">(null);
  const job = useRef(0);

  const pct = Math.round((w / ow) * 100);
  const range = clamp(pct, 1, 400);
  const lossy = fmt !== "image/png";
  const key = `${w}x${h}|${fmt}|${limit}`;

  const setSize = (nw: number, nh: number) => { setW(nw); setH(nh); setWTxt(String(nw)); setHTxt(String(nh)); };
  const setPct = (p: number) => setSize(clamp(Math.round((ow * p) / 100), 1, MAX_SIDE), clamp(Math.round((oh * p) / 100), 1, MAX_SIDE));
  const onW = (v: string) => {
    setWTxt(v);
    const n = clamp(Math.round(+v || 0), 0, MAX_SIDE); if (!n) return;
    setW(n);
    if (lock) { const nh = clamp(Math.round((n * oh) / ow), 1, MAX_SIDE); setH(nh); setHTxt(String(nh)); }
  };
  const onH = (v: string) => {
    setHTxt(v);
    const n = clamp(Math.round(+v || 0), 0, MAX_SIDE); if (!n) return;
    setH(n);
    if (lock) { const nw = clamp(Math.round((n * ow) / oh), 1, MAX_SIDE); setW(nw); setWTxt(String(nw)); }
  };
  const toggleLock = () => {
    const next = !lock; setLock(next);
    if (next) { const nh = clamp(Math.round((w * oh) / ow), 1, MAX_SIDE); setH(nh); setHTxt(String(nh)); }
  };

  /** Calcule l'image finale pour les réglages actuels (poids maximal compris). */
  const compute = async (): Promise<Result> => {
    if (limit == null) {
      const blob = await resizeBlob(src, w, h, fmt, Q_MAX);
      return { key, blob, w, h, fits: true, scaled: false };
    }
    const cache = new Map<string, Blob>();
    const encode = async (scale: number, q: number) => {
      const nw = Math.max(1, Math.round(w * scale)), nh = Math.max(1, Math.round(h * scale));
      const b = await resizeBlob(src, nw, nh, fmt, q);
      cache.set(`${scale}|${q}`, b);
      return b.size;
    };
    const fit = await fitUnder(encode, limit, lossy);
    const blob = cache.get(`${fit.scale}|${fit.quality}`)!;
    return { key, blob, w: Math.max(1, Math.round(w * fit.scale)), h: Math.max(1, Math.round(h * fit.scale)), fits: fit.fits, scaled: fit.scale < 1 };
  };

  // Aperçu du résultat (poids, dimensions), recalculé un instant après le dernier réglage
  useEffect(() => {
    const id = ++job.current;
    const t = setTimeout(async () => {
      setCalc(true);
      try { const r = await compute(); if (id === job.current) setRes(r); }
      catch { if (id === job.current) setRes(null); }
      if (id === job.current) setCalc(false);
    }, 350);
    return () => clearTimeout(t);
    // compute dépend exactement de ces réglages
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = async () => (res && res.key === key ? res : compute());
  const run = async (kind: "copy" | "save" | "add", fn: (r: Result) => Promise<void>) => {
    setBusy(kind);
    try { await fn(await current()); } catch { toast("L'opération a échoué. Essayez une taille plus petite.", "error"); }
    setBusy(null);
  };
  const copy = () => run("copy", async (r) => {
    try { await copyImageBlob(r.blob); toast(`Image ${fmtNum(r.w)} × ${fmtNum(r.h)} recopiée, prête à coller`); }
    catch { toast("La copie est bloquée par le navigateur. Utilisez « Enregistrer » à la place.", "error"); }
  });
  const save = () => run("save", async (r) => {
    const name = `presse-vue-${r.w}x${r.h}-${stamp()}.${extFor(r.blob.type)}`; // type réel : Safari ne sait pas créer du WebP
    downloadBlob(r.blob, name); toast(`Enregistrement de « ${name} » (${fmtBytes(r.blob.size)})`);
  });
  const add = () => run("add", async (r) => { await onAdd(r.blob, r.w, r.h, r.blob.type); });

  const spinner = <><LoaderCircle className="w-4 h-4 spin" /><span>Un instant…</span></>;
  const seg = (on: boolean) => `h-8 pointer-coarse:h-10 flex-1 px-2 rounded-sm text-[13px] font-medium tabular transition-colors ${on ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"}`;
  const fresh = res && res.key === key;

  return (
    <Modal onClose={onClose} label="Taille et format" width="sm:max-w-md md:max-w-3xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Taille et format</h3>
          <p className="mt-0.5 text-sm text-muted-foreground tabular">Originale : {fmtNum(ow)} × {fmtNum(oh)} px · {fmtBytes(src.size)}</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="md:grid md:grid-cols-2 md:gap-7">
      <div>
      {/* Résultat : le chiffre clé, en grand */}
      <div className="mt-5 rounded-md bg-soft border border-border px-4 py-3.5 flex items-end justify-between gap-3" aria-live="polite">
        <div>
          <p className="text-xs text-muted-foreground">Résultat</p>
          <p className="text-3xl font-semibold tracking-[-0.03em] tabular leading-tight">
            {fresh ? fmtBytes(res.blob.size) : <span className="text-muted-foreground">…</span>}
          </p>
        </div>
        <p className="text-sm font-medium tabular text-accent-foreground pb-1 text-right">
          {calc || !fresh ? <span className="inline-flex items-center gap-1.5 text-muted-foreground"><LoaderCircle className="w-3.5 h-3.5 spin" />Calcul…</span>
            : <>{fmtNum(res.w)} × {fmtNum(res.h)} px</>}
        </p>
      </div>
      {fresh && limit != null && (
        <p className={`mt-1.5 text-xs ${res.fits ? "text-muted-foreground" : "text-danger"}`}>
          {!res.fits ? `Impossible de descendre sous ${limitLabel(limit)} : essayez JPEG ou WebP.` : res.scaled ? `Taille réduite pour tenir sous ${limitLabel(limit)}.` : `Tient sous ${limitLabel(limit)} sans réduire la taille.`}
        </p>
      )}

      <p className="mt-5 text-[13px] font-medium text-foreground-2">Taille</p>
      <input type="range" className="rng w-full mt-3" min={1} max={400} step={1} value={range} aria-label="Échelle en pourcentage"
        style={{ ["--p" as string]: ((range - 1) / 399) * 100 + "%" }} onChange={(e) => setPct(+e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[25, 50, 75, 100, 150, 200].map((p) => (
          <button key={p} onClick={() => setPct(p)} aria-pressed={pct === p}
            className={`btn h-8 pointer-coarse:h-10 px-3 text-[13px] tabular ${pct === p ? "btn-ghost is-on" : "btn-secondary"}`}>{p} %</button>
        ))}
        <button onClick={() => setPct(viewPct)} className="btn btn-secondary h-8 pointer-coarse:h-10 px-3 text-[13px]">Affichée · {viewPct} %</button>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        {([["Largeur", wTxt, onW, () => setWTxt(String(w))], ["Hauteur", hTxt, onH, () => setHTxt(String(h))]] as const).map(([label, val, on, blur], i) => (
          <label key={label} className={`block ${i ? "col-start-3" : ""}`}>
            <span className="text-[13px] text-muted-foreground">{label}</span>
            <span className="relative block mt-1">
              <input type="number" inputMode="numeric" min={1} max={MAX_SIDE} value={val} onChange={(e) => on(e.target.value)} onBlur={blur}
                className="num w-full h-10 pointer-coarse:h-11 rounded-md pl-3 pr-9 text-sm font-medium tabular" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">px</span>
            </span>
          </label>
        ))}
        <button onClick={toggleLock} aria-label="Garder les proportions" title="Garder les proportions" aria-pressed={lock}
          className={`btn btn-ghost btn-icon col-start-2 row-start-1 ${lock ? "is-on" : ""}`}>
          {lock ? <Link className="w-4 h-4" /> : <Unlink className="w-4 h-4" />}
        </button>
      </div>

      </div>
      <div className="flex flex-col">
      <p className="mt-5 text-[13px] font-medium text-foreground-2">Format</p>
      <div className="mt-2 flex p-0.5 rounded-md bg-soft border border-border" role="radiogroup" aria-label="Format">
        {FORMATS.map((f) => <button key={f.id} role="radio" aria-checked={fmt === f.id} onClick={() => setFmt(f.id)} className={seg(fmt === f.id)}>{f.label}</button>)}
      </div>
      <p className={`mt-1.5 text-xs ${fresh && res.blob.type !== fmt ? "text-warn" : "text-muted-foreground"}`}>
        {fresh && res.blob.type !== fmt ? `Ce navigateur ne sait pas créer ce format : l'image sera en ${extFor(res.blob.type).toUpperCase()}.` : FORMATS.find((f) => f.id === fmt)!.hint}
      </p>

      <p className="mt-4 text-[13px] font-medium text-foreground-2">Poids maximal</p>
      <div className="mt-2 flex p-0.5 rounded-md bg-soft border border-border" role="radiogroup" aria-label="Poids maximal">
        {LIMITS.map((b) => <button key={String(b)} role="radio" aria-checked={limit === b} onClick={() => setLimit(b)} className={seg(limit === b)}>{limitLabel(b)}</button>)}
      </div>

      <div className="mt-6 md:mt-auto pt-5 border-t border-border md:border-t-0 md:pt-6 flex flex-col gap-2">
        {lossy ? <>
          <button data-autofocus onClick={save} disabled={!!busy} className="btn btn-primary h-11 w-full">
            {busy === "save" ? spinner : <><Download className="w-4 h-4" />Enregistrer en {FORMATS.find((f) => f.id === fmt)!.label}</>}
          </button>
          <button onClick={add} disabled={!!busy} className="btn btn-secondary w-full">
            {busy === "add" ? spinner : <><Plus className="w-4 h-4" />Ajouter à l&apos;historique</>}
          </button>
          <p className="text-xs text-muted-foreground text-center">Le presse-papiers n&apos;accepte que le PNG : enregistrez le fichier pour garder ce poids.</p>
        </> : <>
          <button data-autofocus onClick={copy} disabled={!!busy} className="btn btn-primary h-11 w-full">
            {busy === "copy" ? spinner : <><Copy className="w-4 h-4" /><span>Recopier l&apos;image</span></>}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={save} disabled={!!busy} className="btn btn-secondary">{busy === "save" ? spinner : <><Download className="w-4 h-4" />Enregistrer</>}</button>
            <button onClick={add} disabled={!!busy} className="btn btn-secondary">{busy === "add" ? spinner : <><Plus className="w-4 h-4" />Ajouter à l&apos;historique</>}</button>
          </div>
        </>}
      </div>
      </div>
      </div>
    </Modal>
  );
}
