"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, ScanText, Upload } from "lucide-react";
import type { OcrProgress } from "@/lib/ocr";
import type { HistStatus, HtmlView, Item } from "@/lib/types";
import { KIND, extFor, fileTypeLabel, fmtBytes, fmtNum, isMac, titleOf, uid } from "@/lib/format";
import { dbAll, dbClear, dbDel, dbPut, openDb } from "@/lib/db";
import { fromDataTransfer, ingest, readClipboardApi, type Clip } from "@/lib/ingest";
import { copyItem, downloadBlob, downloadItem } from "@/lib/actions";
import { MarkdownError } from "@/lib/markdownError";
import { tokenEstimate } from "@/lib/pdfMarkdown";
import { makeThumb } from "@/lib/media";
import { matches, ordered } from "@/lib/search";
import { revoke } from "@/lib/objectUrls";
import type { ViewerApi } from "@/lib/viewerEngine";
import { useTheme } from "@/hooks/useTheme";
import { usePwa } from "@/hooks/usePwa";
import { Header } from "./Header";
import { HistoryPanel, HistoryStrip } from "./History";
import { EmptyState } from "./EmptyState";
import dynamic from "next/dynamic";

// Chargés à la demande : l'écran d'accueil n'a besoin ni de la visionneuse ni des modales.
const Viewer = dynamic(() => import("./Viewer").then((m) => m.Viewer), { loading: () => <ViewerSkeleton /> });
const ResizeDialog = dynamic(() => import("./ResizeDialog").then((m) => m.ResizeDialog));
const ImageEditor = dynamic(() => import("./ImageEditor").then((m) => m.ImageEditor));
const ConfirmDialog = dynamic(() => import("./Dialogs").then((m) => m.ConfirmDialog));

/** Longueur et jetons estimés d'un résultat Markdown, pour la notification. */
const sizeNote = (text: string, ext?: string) => (ext === "md" ? ` · ${fmtNum(text.length)} caractères, ≈ ${fmtNum(tokenEstimate(text))} jetons` : "");

/** Conversion en cours (PDF, Word) : rangée dans la pile des notifications. */
function WorkCard({ label }: { label: string }) {
  const stack = typeof document !== "undefined" ? document.getElementById("toast-stack") : null;
  if (!stack) return null;
  return createPortal(
    <div role="status" className="order-first pointer-events-auto rounded-md bg-card border border-border shadow-pop px-3.5 py-3 flex items-center gap-2.5 anim-in">
      <LoaderCircle className="w-[18px] h-[18px] shrink-0 spin text-accent-foreground" />
      <p className="text-sm flex-1">{label}…</p>
    </div>,
    stack,
  );
}

/** Progression de la lecture du texte : en bas à droite (sous l'en-tête sur téléphone), annulable. */
function OcrCard({ p, onCancel }: { p: OcrProgress; onCancel: () => void }) {
  const pct = Math.round(p.stage === "read" ? 30 + p.progress * 70 : p.progress * 30);
  const stack = typeof document !== "undefined" ? document.getElementById("toast-stack") : null;
  if (!stack) return null;
  // Rangée dans la pile des notifications : en tête, jamais par-dessus
  return createPortal(
    <div role="status" className="order-first pointer-events-auto rounded-md bg-card border border-border shadow-pop px-3.5 py-3 anim-in">
      <div className="flex items-center gap-2.5">
        <ScanText className="w-[18px] h-[18px] shrink-0 text-accent-foreground" />
        <p className="text-sm font-medium flex-1">{p.stage === "read" ? "Lecture du texte…" : "Préparation de la lecture…"}</p>
        <span className="text-xs text-muted-foreground tabular" aria-hidden="true">{pct} %</span>
      </div>
      <div className="mt-2.5 h-1.5 rounded-full bg-soft overflow-hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{p.stage === "prepare" ? "La première fois, le moteur se charge (≈ 8 Mo)." : "Tout se fait sur votre appareil."}</p>
        <button onClick={onCancel} className="btn btn-ghost h-8 px-2.5 text-[13px] -mr-1.5">Annuler</button>
      </div>
    </div>,
    stack,
  );
}

function ViewerSkeleton() {
  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 py-2.5 flex items-center gap-3 border-b border-border">
        <div className="skel w-9 h-9 rounded-md" /><div className="flex-1 space-y-2"><div className="skel h-3.5 rounded-full w-1/3" /><div className="skel h-2.5 rounded-full w-1/4" /></div>
      </div>
      <div className="flex-1 skel" />
    </div>
  );
}
import { ToastProvider, useToast } from "./Toasts";
import { ErrorBoundary } from "./ErrorBoundary";

const MAX_ITEMS = 60;
type Dialog =
  | { type: "resize"; viewPct: number }
  | { type: "edit"; item: Item; src: Blob }
  | { type: "confirm"; title: string; message: string; confirmLabel: string; onConfirm: () => void }
  | null;

export default function PresseVue() {
  return (
    <ToastProvider>
      <App />
    </ToastProvider>
  );
}

function App() {
  const toast = useToast();
  const { mode, setMode } = useTheme();
  const onInstalled = useCallback(() => toast("Presse-Vue est installée : retrouvez-la avec vos applications"), [toast]);
  const { canInstall, install } = usePwa(onInstalled);
  const [items, setItems] = useState<Item[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hist, setHist] = useState<HistStatus>("loading");
  const [view, setView] = useState<HtmlView>("preview");
  const [textSize, setTextSize] = useState(16);
  const [jsonPretty, setJsonPretty] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dragOver, setDragOver] = useState(false);
  const [mac, setMac] = useState(false);
  const [tick, setTick] = useState(0);
  const [ocr, setOcr] = useState<OcrProgress | null>(null);
  const [query, setQuery] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const ocrAbort = useRef<AbortController | null>(null);
  const apiRef = useRef<ViewerApi | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);

  const active = items.find((i) => i.id === activeId) || null;
  /* Ce que montre l'historique : épinglés d'abord, filtrés par la recherche (les flèches suivent cet ordre) */
  const shown = useMemo(() => ordered(items).filter((i) => matches(i, query)), [items, query]);

  const select = useCallback((id: string | null) => {
    setActiveId(id); setView("preview"); setJsonPretty(false);
  }, []);

  /* ---------- Historique (IndexedDB) ---------- */
  const loadHistory = useCallback(async () => {
    setHist("loading");
    try {
      await openDb();
      const all = (await dbAll()) || [];
      setItems((prev) => {
        const map = new Map<string, Item>();
        [...prev, ...all].forEach((i) => map.set(i.id, i));
        return [...map.values()].sort((a, b) => b.createdAt - a.createdAt);
      });
      setHist("ready");
      setActiveId((cur) => cur ?? (all.sort((a, b) => b.createdAt - a.createdAt)[0]?.id || null));
    } catch {
      setHist("error");
    }
  }, []);

  useEffect(() => {
    // Chargement initial de l'historique local, impossible pendant le rendu statique.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadHistory();
    setMac(isMac());
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, [loadHistory]);

  const addItems = useCallback(async (list: Item[], pick: string) => {
    for (const it of list) { try { await dbPut(it); } catch { /* reste en mémoire */ } }
    const next = [...list.slice().reverse(), ...itemsRef.current];
    // Au-delà de la limite, on retire les plus anciens, jamais un épinglé
    const removed: Item[] = [];
    const fresh = new Set(list.map((i) => i.id)); // ce qu'on vient d'ajouter n'est jamais retiré
    while (next.length > MAX_ITEMS) {
      const idx = next.findLastIndex((i) => !i.pinned && !fresh.has(i.id));
      if (idx < 0) break;
      removed.push(...next.splice(idx, 1));
    }
    itemsRef.current = next;
    setItems(next);
    removed.forEach((o) => { revoke(o.blob, o.image, o.thumb); dbDel(o.id).catch(() => {}); });
    setHist((h) => (h === "loading" ? h : "ready"));
    select(pick);
  }, [select]);

  /* ---------- Collage ---------- */
  const handleClip = useCallback(async (clip: Clip | null) => {
    if (!clip) return;
    const res = await ingest(clip, itemsRef.current[0]);
    if (res.type === "empty") return toast("Le presse-papiers semble vide ou son contenu n'est pas lisible par le navigateur.", "error");
    if (res.type === "duplicate") {
      select(res.id);
      return toast(res.kind === "image" ? "Déjà affichée — c'est la même image" : "Déjà affiché — c'est le même contenu", "info");
    }
    // l'élément choisi passe en dernier pour finir en haut de l'historique
    const ordered = res.items.slice().sort((a, b) => Number(a.id === res.pick) - Number(b.id === res.pick));
    await addItems(ordered, res.pick);
    const sel = res.items.find((c) => c.id === res.pick)!;
    const extra = res.items.length - 1;
    toast(`${sel.kind === "file" ? fileTypeLabel(sel.mime, sel.name || "") : KIND[sel.kind].label} collé${sel.kind === "image" ? "e" : ""}${extra ? ` (+${extra} autre${extra > 1 ? "s" : ""})` : ""}`);
  }, [addItems, select, toast]);

  const pasteViaApi = useCallback(async () => {
    try { await handleClip(await readClipboardApi()); }
    catch {
      const coarse = matchMedia("(pointer: coarse)").matches;
      toast(`Le navigateur bloque le bouton ici — appuyez simplement sur ${isMac() ? "⌘ + V" : "Ctrl + V"}${coarse ? ", ou touchez la zone de collage puis « Coller »" : ""}.`, "info");
    }
  }, [handleClip, toast]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return; // fenêtre ou éditeur ouvert : on ne change pas d'élément
      const t = e.target as HTMLElement;
      if (t && /INPUT|TEXTAREA/.test(t.tagName)) return; // laisse coller dans les champs de saisie
      e.preventDefault();
      handleClip(fromDataTransfer(e.clipboardData));
      document.querySelectorAll<HTMLElement>("[data-pastezone]").forEach((z) => { z.textContent = ""; z.blur(); });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [handleClip]);

  /* ---------- Glisser-déposer ---------- */
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const enter = (e: DragEvent) => { if (!hasFiles(e) || document.querySelector('[aria-modal="true"]')) return; e.preventDefault(); depth++; setDragOver(true); };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (!hasFiles(e)) return; if (--depth <= 0) { depth = 0; setDragOver(false); } };
    const drop = (e: DragEvent) => { if (!hasFiles(e)) return; if (document.querySelector('[aria-modal="true"]')) { e.preventDefault(); return; } e.preventDefault(); depth = 0; setDragOver(false); handleClip(fromDataTransfer(e.dataTransfer)); };
    window.addEventListener("dragenter", enter); window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave); window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter); window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop);
    };
  }, [handleClip]);

  /* ---------- Actions ---------- */
  const removeItem = useCallback((it: Item) => {
    setDialog({
      type: "confirm", title: "Supprimer cet élément ?", confirmLabel: "Supprimer",
      message: `« ${titleOf(it)} » sera retiré de l'historique. Votre presse-papiers n'est pas touché.`,
      onConfirm: () => {
        const list = itemsRef.current, idx = list.findIndex((x) => x.id === it.id);
        const next = list.filter((x) => x.id !== it.id);
        setItems(next);
        revoke(it.blob, it.image, it.thumb);
        dbDel(it.id).catch(() => {});
        setActiveId((cur) => (cur === it.id ? (next[idx] || next[idx - 1])?.id || null : cur));
        toast("Élément supprimé");
      },
    });
  }, [toast]);

  const clearAll = useCallback(() => {
    const gone = itemsRef.current.filter((i) => !i.pinned), kept = itemsRef.current.length - gone.length;
    if (!gone.length) return toast(kept ? "Il ne reste que des éléments épinglés" : "L'historique est déjà vide", "info");
    setDialog({
      type: "confirm", title: "Vider l'historique ?", confirmLabel: "Tout effacer",
      message: `${gone.length > 1 ? `Les ${gone.length} éléments seront effacés` : "L'élément sera effacé"} de Presse-Vue${kept ? `, sauf ${kept > 1 ? `les ${kept} épinglés` : "l'épinglé"}` : ""}. Votre presse-papiers n'est pas touché.`,
      onConfirm: () => {
        gone.forEach((i) => { revoke(i.blob, i.image, i.thumb); dbDel(i.id).catch(() => {}); });
        const rest = itemsRef.current.filter((i) => i.pinned);
        if (!rest.length) dbClear().catch(() => {});
        setItems(rest);
        setActiveId((cur) => (rest.some((i) => i.id === cur) ? cur : rest[0]?.id || null));
        toast("Historique vidé");
      },
    });
  }, [toast]);

  const togglePin = useCallback((it: Item) => {
    const next = { ...it, pinned: !it.pinned };
    setItems((list) => list.map((x) => (x.id === it.id ? next : x)));
    dbPut(next).catch(() => {});
    // Demande au navigateur de ne pas effacer le stockage de lui-même (Safari le fait après 7 jours sans visite)
    if (next.pinned) navigator.storage?.persist?.().catch(() => {});
    toast(next.pinned ? "Épinglé : il restera en haut de l'historique" : "Retiré des épinglés", "info");
  }, [toast]);

  const onCopy = useCallback(async () => {
    if (!active) return;
    try { toast(await copyItem(active, view, jsonPretty)); }
    catch { toast(active.kind === "file" ? "Un fichier ne peut pas être recopié dans le presse-papiers." : "La copie est bloquée par le navigateur. Utilisez « Enregistrer » à la place.", "error"); }
  }, [active, view, jsonPretty, toast]);

  const onDownload = useCallback(() => {
    if (!active) return;
    toast(`Enregistrement de « ${downloadItem(active, view, jsonPretty)} »`);
  }, [active, view, jsonPretty, toast]);

  const onConvert = useCallback(async (input: string | Promise<string>, what: string, ext?: string) => {
    if (typeof input === "string" && !input.trim()) return toast("Rien à convertir ici.", "info");
    // Résultat vide : la promesse échoue, donc le presse-papiers n'est pas remplacé par du vide
    const p = Promise.resolve(input).then((t) => { if (!t.trim()) throw new Error("vide"); return t; });
    if (typeof input !== "string") setWorking(what);
    // La copie part dans le clic, même si le texte arrive plus tard : le navigateur ne l'accepterait plus après
    let copyP: Promise<unknown>;
    try {
      copyP = typeof ClipboardItem !== "undefined"
        ? navigator.clipboard.write([new ClipboardItem({ "text/plain": p.then((t) => new Blob([t], { type: "text/plain" })) })])
        : p.then((t) => navigator.clipboard.writeText(t));
    } catch (e) { copyP = Promise.reject(e); }
    copyP.catch(() => {});
    let text: string;
    try { text = await p; }
    catch (e) {
      if ((e as Error).message === "vide") return toast("Rien à convertir ici.", "info");
      return toast(e instanceof MarkdownError ? e.message : "La conversion a échoué.", "error");
    }
    finally { setWorking(null); }
    const copied = await copyP.then(() => true, () => false);
    const it: Item = { id: uid(), createdAt: Date.now(), kind: "text", text, name: what, ext };
    await addItems([it], it.id);
    toast(`${what} : ${copied ? "copié" : "prêt, cliquez sur « Recopier »"}${sizeNote(text, ext)}`, copied ? "success" : "info");
  }, [addItems, toast]);

  const onSaveText = useCallback(async (input: string | Promise<string>, filename: string, what: string) => {
    if (typeof input !== "string") setWorking(what);
    try {
      const text = await input;
      if (!text.trim()) return toast("Rien à enregistrer ici.", "info");
      downloadBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), filename);
      toast(`Enregistrement de « ${filename} »${sizeNote(text, "md")}`);
    } catch (e) {
      toast(e instanceof MarkdownError ? e.message : "La conversion a échoué.", "error");
    } finally { setWorking(null); }
  }, [toast]);

  /* Lecture du texte de l'image affichée : le résultat devient un élément Texte, recopié */
  const runOcr = useCallback(async () => {
    const src = active;
    const img = src ? (src.kind === "image" ? src.blob : src.image) : undefined;
    if (!src || !img || ocrAbort.current) return;
    const ctrl = new AbortController();
    ocrAbort.current = ctrl;
    setOcr({ stage: "prepare", progress: 0 });
    try {
      const { readText } = await import("@/lib/ocr");
      const text = await readText(img, setOcr, ctrl.signal);
      if (!text) toast("Aucun texte lisible dans cette image.", "info");
      else await onConvert(text, `Texte de « ${titleOf(src)} »`);
    } catch (e) {
      if ((e as Error).name === "AbortError") toast("Lecture du texte annulée", "info");
      else toast("La lecture du texte a échoué. Réessayez dans un instant.", "error");
    } finally {
      ocrAbort.current = null;
      setOcr(null);
    }
  }, [active, onConvert, toast]);

  /* Éditeur : l'élément est figé à l'ouverture (un collage pendant l'édition ne le change pas) */
  const openEdit = useCallback(() => {
    const src = active ? (active.kind === "image" ? active.blob : active.image) : undefined;
    if (active && src) setDialog({ type: "edit", item: active, src });
  }, [active]);

  const onEdited = useCallback(async (blob: Blob, w: number, h: number, copied: boolean) => {
    const base = dialog?.type === "edit" ? titleOf(dialog.item) : "Image";
    const it: Item = { id: uid(), createdAt: Date.now(), kind: "image", blob, mime: "image/png", size: blob.size, w, h, name: `${base} (modifiée)` };
    it.thumb = await makeThumb(blob, w, h);
    setDialog(null);
    await addItems([it], it.id);
    toast(copied ? "Image modifiée : copiée, prête à coller" : "Image modifiée : prête, cliquez sur « Recopier »", copied ? "success" : "info");
  }, [dialog, addItems, toast]);

  const openResize = useCallback(() => {
    if (active && (active.kind === "image" || (active.kind === "html" && active.image))) setDialog({ type: "resize", viewPct: Math.round((apiRef.current?.scale() ?? 1) * 100) });
  }, [active]);

  const onResizedAdd = useCallback(async (blob: Blob, w: number, h: number, type: string) => {
    const it: Item = { id: uid(), createdAt: Date.now(), kind: "image", blob, mime: type, size: blob.size, w, h, name: `Image ${fmtNum(w)} × ${fmtNum(h)} (${extFor(type).toUpperCase()}, ${fmtBytes(blob.size)})` };
    it.thumb = await makeThumb(blob, w, h);
    setDialog(null);
    await addItems([it], it.id);
    toast("Image ajoutée à l'historique");
  }, [addItems, toast]);

  /* ---------- Clavier ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog?.type === "edit") return; // l'éditeur gère son clavier
      const t = e.target as HTMLElement;
      if (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.closest?.('[role="menu"]')) return;
      if (e.key === "Escape") {
        if (dialog) return setDialog(null);
        if (apiRef.current?.isFs()) { apiRef.current.toggleFs(); return; }
      }
      if (dialog || e.ctrlKey || e.metaKey || e.altKey) return;
      const api = apiRef.current;
      if (api) {
        if (e.key === "+" || e.key === "=") { api.zoomCenter(1.25); e.preventDefault(); }
        else if (e.key === "-") { api.zoomCenter(0.8); e.preventDefault(); }
        else if (e.key === "0") api.fit();
        else if (e.key === "1") api.one();
        else if (e.key === "f" || e.key === "F") api.toggleFs();
        else if (e.key === "r" || e.key === "R") openResize();
        else if (e.key === "e" || e.key === "E") runOcr();
        else if (e.key === "m" || e.key === "M") openEdit();
      }
      if (e.key === "/") { const f = document.getElementById("hist-search"); if (f) { e.preventDefault(); f.focus(); } return; }
      if ((e.key === "p" || e.key === "P") && active) { togglePin(active); return; }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && shown.length) {
        const i = shown.findIndex((x) => x.id === activeId);
        const n = shown[Math.min(shown.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))];
        if (n && n.id !== activeId) { e.preventDefault(); select(n.id); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dialog, shown, active, activeId, select, openResize, runOcr, openEdit, togglePin]);

  /* La puce active reste visible dans la bande mobile */
  useEffect(() => {
    document.querySelector(`#histStrip [data-id="${activeId}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);

  const resizeSrc = active ? (active.kind === "image" ? active.blob : active.image) : undefined;

  return (
    <>
      <div className="h-[100dvh] flex flex-col" inert={!!dialog}>
        <Header showPaste={!!active} mac={mac} onPaste={pasteViaApi} mode={mode} setMode={setMode} onInstall={canInstall ? install : undefined} />
        <div className="flex-1 min-h-0 flex">
          {(hist !== "ready" || items.length > 0) && <HistoryPanel items={shown} total={items.length} query={query} setQuery={setQuery} activeId={activeId} status={hist} tick={tick} onSelect={select} onClear={clearAll} onRetry={loadHistory} />}
          <main className="flex-1 min-w-0 flex flex-col">
            <HistoryStrip items={ordered(items)} activeId={activeId} status={hist} onSelect={select} />
            <section className="flex-1 min-h-0 flex flex-col overflow-hidden" aria-label="Contenu collé">
              {active ? (
                <ErrorBoundary key={active.id}>
                <Viewer key={active.id} it={active} view={view} setView={setView} textSize={textSize} setTextSize={setTextSize}
                    jsonPretty={jsonPretty} setJsonPretty={setJsonPretty} apiRef={apiRef}
                    onCopy={onCopy} onDownload={onDownload} onDelete={() => removeItem(active)} onResize={openResize} onConvert={onConvert} onSaveText={onSaveText} onOcr={runOcr} ocrBusy={!!ocr} onEdit={openEdit} onPin={() => togglePin(active)} />
                </ErrorBoundary>
              ) : (
                <EmptyState mac={mac} onPaste={pasteViaApi} onFiles={(files) => handleClip({ files, html: "", text: "" })} />
              )}
            </section>
          </main>
        </div>
      </div>

      {ocr && <OcrCard p={ocr} onCancel={() => ocrAbort.current?.abort()} />}
      {working && <WorkCard label={working} />}

      {dragOver && (
        <div className="fixed inset-0 z-[70] p-3 bg-overlay pointer-events-none anim-in">
          <div className="h-full rounded-lg border-2 border-dashed border-primary bg-background/85 flex items-center justify-center">
            <div className="text-center anim-pop">
              <div className="w-14 h-14 mx-auto rounded-lg bg-primary text-primary-foreground flex items-center justify-center"><Upload className="w-6 h-6" /></div>
              <p className="mt-4 text-2xl font-semibold tracking-tight">Déposez pour afficher</p>
              <p className="mt-1 text-sm text-muted-foreground">Image, PDF, vidéo, texte : tout type de fichier.</p>
            </div>
          </div>
        </div>
      )}

      {dialog?.type === "confirm" && (
        <ConfirmDialog title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel}
          onCancel={() => setDialog(null)} onConfirm={() => { dialog.onConfirm(); setDialog(null); }} />
      )}
      {dialog?.type === "edit" && (
        <ErrorBoundary onReset={() => setDialog(null)}>
          <ImageEditor src={dialog.src} onClose={() => setDialog(null)} onDone={onEdited} toast={toast} />
        </ErrorBoundary>
      )}
      {dialog?.type === "resize" && active && resizeSrc && (
        <ResizeDialog src={resizeSrc} ow={(active.kind === "image" ? active.w : active.iw) || 1} oh={(active.kind === "image" ? active.h : active.ih) || 1}
          viewPct={dialog.viewPct} onClose={() => setDialog(null)} onAdd={onResizedAdd} toast={toast} />
      )}
    </>
  );
}
