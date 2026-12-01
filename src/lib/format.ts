import type { Item, Kind } from "./types";

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const fmtNum = (n: number) => n.toLocaleString("fr-CA");

export function fmtBytes(b?: number): string {
  if (b == null) return "";
  const u = ["o", "Ko", "Mo", "Go"];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return (i ? b.toLocaleString("fr-CA", { maximumFractionDigits: b < 10 ? 1 : 0 }) : String(b)) + " " + u[i];
}

export function fmtAgo(t: number): string {
  const s = (Date.now() - t) / 1000;
  if (s < 45) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return new Date(t).toLocaleDateString("fr-CA", { day: "numeric", month: "short" });
}

/** Rubrique de l'historique : Aujourd'hui, Hier, ou la date. */
export function dayGroup(t: number): string {
  const d = new Date(t), now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (t >= start) return "Aujourd'hui";
  if (t >= start - 86400000) return "Hier";
  return d.toLocaleDateString("fr-CA", { day: "numeric", month: "long", ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
}

export function stamp(): string {
  const d = new Date(), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

const EXT: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp",
  "image/svg+xml": "svg", "image/bmp": "bmp", "image/avif": "avif",
};
export const extFor = (mime = "") => EXT[mime] || (mime.split("/")[1] || "bin").split("+")[0];

export const KIND: Record<Kind, { label: string }> = {
  image: { label: "Image" },
  text: { label: "Texte" },
  html: { label: "Contenu riche" },
  file: { label: "Fichier" },
};

export function titleOf(it: Item): string {
  if (it.kind === "image") return it.name || `Image ${fmtNum(it.w || 0)} × ${fmtNum(it.h || 0)}`;
  if (it.kind === "file") return it.name || "Fichier";
  if (it.name) return it.name; // résultat d'une conversion ou d'une lecture de texte
  const t = (it.text || "").trim().replace(/\s+/g, " ");
  return t ? (t.length > 60 ? t.slice(0, 60) + "…" : t) : "Contenu HTML";
}

/** Type à afficher sous un titre, sauf si le titre le dit déjà (« Image 1 600 × 1 000 »). */
export const kindLabelFor = (it: Item) => (it.kind === "file" || titleOf(it).startsWith(KIND[it.kind].label) ? "" : KIND[it.kind].label);

export function textStats(t: string) {
  return {
    chars: t.length,
    words: (t.match(/\S+/g) || []).length,
    lines: t ? t.split(/\r\n|\r|\n/).length : 0,
  };
}

export function metaOf(it: Item): string {
  if (it.kind === "image") return `${it.name ? `${fmtNum(it.w || 0)} × ${fmtNum(it.h || 0)} px · ` : ""}${fmtBytes(it.size)} · ${extFor(it.mime).toUpperCase()}`;
  if (it.kind === "file") return `${fileTypeLabel(it.mime, it.name || "")} · ${fmtBytes(it.size)}`;
  const s = textStats(it.text || "");
  const pl = (n: number, w: string) => `${fmtNum(n)} ${w}${n > 1 ? "s" : ""}`;
  return `${pl(s.chars, "caractère")} · ${pl(s.words, "mot")} · ${pl(s.lines, "ligne")}`;
}

export function jsonOf(t?: string): unknown {
  const s = (t || "").trim();
  if (!/^[\[{]/.test(s) || s.length > 5e6) return null;
  try { return JSON.parse(s); } catch { return null; }
}
export const prettyJson = (t: string) => { const j = jsonOf(t); return j == null ? t : JSON.stringify(j, null, 2); };

/* Types de fichiers. Attention : « openxmlformats » (Excel, Word) contient « xml » : on compare des types exacts. */
const TEXT_MIME = /^(text\/|application\/(json|xml|javascript|x-javascript|ecmascript|x-yaml|yaml|x-sh|sql|toml|x-ndjson)$)|\+(json|xml)$/i;
const TEXT_EXT = /\.(txt|md|csv|tsv|json|xml|ya?ml|log|ini|toml|js|mjs|ts|tsx|jsx|py|cs|cpp|c|h|java|html?|css|sql|sh|ps1|bat)$/i;
export const isTextFile = (mime = "", name = "") => TEXT_MIME.test(mime) || TEXT_EXT.test(name);
const SHEET_MIME = /spreadsheetml|ms-excel|opendocument\.spreadsheet|^text\/(csv|tab-separated-values)$/i;
export const isSpreadsheet = (mime = "", name = "") => SHEET_MIME.test(mime) || /\.(xlsx|xlsm|xlsb|xls|ods|csv|tsv)$/i.test(name);

/** Nom lisible d'un type de fichier (« Classeur Excel » plutôt que « application/vnd.openxmlformats-… »). */
const TYPE_NAMES: [RegExp, string][] = [
  [/\.xls[xmb]?$|spreadsheetml|ms-excel/i, "Classeur Excel"],
  [/\.ods$|opendocument\.spreadsheet/i, "Classeur OpenDocument"],
  [/\.docx?$|wordprocessingml|msword/i, "Document Word"],
  [/\.pptx?$|presentationml|ms-powerpoint/i, "Présentation PowerPoint"],
  [/\.pdf$|\/pdf$/i, "PDF"],
  [/\.csv$|\/csv$/i, "Tableau CSV"],
  [/\.(zip|rar|7z|tar|gz)$|zip|rar|7z|tar|gzip/i, "Archive"],
  [/\.json$|\/json$/i, "JSON"],
  [/\.(txt|md|log)$|^text\/plain/i, "Texte"],
];
export function fileTypeLabel(mime = "", name = ""): string {
  const s = `${name} ${mime}`;
  for (const [re, label] of TYPE_NAMES) if (re.test(name) || re.test(mime)) return label;
  if (mime.startsWith("video/")) return "Vidéo";
  if (mime.startsWith("audio/")) return "Audio";
  if (mime.startsWith("image/")) return `Image ${extFor(mime).toUpperCase()}`;
  const ext = /\.([a-z0-9]{1,6})$/i.exec(name)?.[1];
  return ext ? `Fichier ${ext.toUpperCase()}` : s.trim() ? "Fichier" : "Type inconnu";
}

export const isUrl = (t: string) => /^https?:\/\/\S+$/.test(t.trim());
export const isColor = (t: string) => /^(#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([^)]+\)|hsla?\([^)]+\))$/i.test(t.trim());

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
