"use client";
import { useState } from "react";
import { Copy, Download, Link, LoaderCircle, Plus, Unlink } from "lucide-react";
import { CloseButton, Modal } from "./Modal";
import { clamp, extFor, fmtNum, stamp } from "@/lib/format";
import { MAX_SIDE, resizeBlob } from "@/lib/media";
import { copyImageBlob, downloadBlob } from "@/lib/actions";

type Props = {
  src: Blob; ow: number; oh: number; viewPct: number;
  onClose: () => void;
  onAdd: (blob: Blob, w: number, h: number, type: string) => Promise<void>;
  toast: (msg: string, type?: "success" | "error" | "info") => void;
};

/** Changer la vraie taille de l'image (en pixels), puis la recopier, l'enregistrer ou l'ajouter à l'historique. */
export function ResizeDialog({ src, ow, oh, viewPct, onClose, onAdd, toast }: Props) {
  const [w, setW] = useState(ow);
  const [h, setH] = useState(oh);
  const [lock, setLock] = useState(true);
  const [wTxt, setWTxt] = useState(String(ow));
  const [hTxt, setHTxt] = useState(String(oh));
  const [busy, setBusy] = useState<null | "copy" | "save" | "add">(null);

  const pct = Math.round((w / ow) * 100);
  const range = clamp(pct, 1, 400);
  const keepType = src.type === "image/jpeg" ? "image/jpeg" : "image/png";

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

  const run = async (kind: "copy" | "save" | "add", fn: () => Promise<void>) => {
    setBusy(kind);
    try { await fn(); } catch { toast("Le redimensionnement a échoué. Essayez une taille plus petite.", "error"); }
    setBusy(null);
  };
  const copy = () => run("copy", async () => {
    const out = await resizeBlob(src, w, h, "image/png");
    try { await copyImageBlob(out); toast(`Image ${fmtNum(w)} × ${fmtNum(h)} recopiée — collez-la où vous voulez`); }
    catch { toast("La copie est bloquée par le navigateur. Utilisez « Enregistrer » à la place.", "error"); }
  });
  const save = () => run("save", async () => {
    const out = await resizeBlob(src, w, h, keepType);
    const name = `presse-vue-${w}x${h}-${stamp()}.${extFor(keepType)}`;
    downloadBlob(out, name); toast(`Enregistrement de « ${name} »`);
  });
  const add = () => run("add", async () => {
    const out = await resizeBlob(src, w, h, keepType);
    await onAdd(out, w, h, keepType);
  });

  const spinner = <><LoaderCircle className="w-4 h-4 spin" /><span>Un instant…</span></>;
  const presets = [25, 50, 75, 150, 200];

  return (
    <Modal onClose={onClose} label="Redimensionner l'image">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Redimensionner l&apos;image</h3>
          <p className="mt-0.5 text-sm text-muted-foreground tabular">Originale : {fmtNum(ow)} × {fmtNum(oh)} px</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="mt-5 rounded-md bg-soft border border-border px-4 py-4 flex items-end justify-between gap-3">
        <p className="text-5xl font-semibold tracking-[-0.03em] tabular leading-none">{pct}<span className="text-2xl text-muted-foreground ml-1">%</span></p>
        <p className="text-sm font-medium tabular text-accent-foreground pb-0.5">{fmtNum(w)} × {fmtNum(h)} px</p>
      </div>
      <input type="range" className="rng w-full mt-5" min={1} max={400} step={1} value={range} aria-label="Échelle en pourcentage"
        style={{ ["--p" as string]: ((range - 1) / 399) * 100 + "%" }} onChange={(e) => setPct(+e.target.value)} />
      <div className="mt-4 flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button key={p} onClick={() => setPct(p)} aria-pressed={pct === p}
            className={`btn h-8 pointer-coarse:h-10 px-3 text-[13px] tabular ${pct === p ? "btn-ghost is-on" : "btn-secondary"}`}>{p} %</button>
        ))}
        <button onClick={() => setPct(viewPct)} className="btn btn-secondary h-8 pointer-coarse:h-10 px-3 text-[13px]">Taille affichée · {viewPct} %</button>
      </div>

      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="block">
          <span className="text-[13px] font-medium text-foreground-2">Largeur</span>
          <span className="relative block mt-1.5">
            <input type="number" inputMode="numeric" min={1} max={MAX_SIDE} value={wTxt} onChange={(e) => onW(e.target.value)} onBlur={() => setWTxt(String(w))}
              className="num w-full h-10 pointer-coarse:h-11 rounded-md pl-3 pr-9 text-sm font-medium tabular" />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">px</span>
          </span>
        </label>
        <button onClick={toggleLock} aria-label="Garder les proportions" title="Garder les proportions" aria-pressed={lock}
          className={`btn btn-ghost btn-icon ${lock ? "is-on" : ""}`}>
          {lock ? <Link className="w-4 h-4" /> : <Unlink className="w-4 h-4" />}
        </button>
        <label className="block">
          <span className="text-[13px] font-medium text-foreground-2">Hauteur</span>
          <span className="relative block mt-1.5">
            <input type="number" inputMode="numeric" min={1} max={MAX_SIDE} value={hTxt} onChange={(e) => onH(e.target.value)} onBlur={() => setHTxt(String(h))}
              className="num w-full h-10 pointer-coarse:h-11 rounded-md pl-3 pr-9 text-sm font-medium tabular" />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">px</span>
          </span>
        </label>
      </div>

      <div className="mt-6 pt-5 border-t border-border flex flex-col gap-2">
        <button data-autofocus onClick={copy} disabled={!!busy} className="btn btn-primary h-11 w-full">
          {busy === "copy" ? spinner : <><Copy className="w-4 h-4" /><span>Recopier l&apos;image redimensionnée</span></>}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={save} disabled={!!busy} className="btn btn-secondary">
            {busy === "save" ? spinner : <><Download className="w-4 h-4" />Enregistrer</>}
          </button>
          <button onClick={add} disabled={!!busy} className="btn btn-secondary">
            {busy === "add" ? spinner : <><Plus className="w-4 h-4" />Ajouter à l&apos;historique</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}
