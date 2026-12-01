/**
 * Reconstruit du Markdown à partir des morceaux de texte d'un PDF (tels que pdf.js les donne).
 * But : un texte compact pour une IA (titres, paragraphes, listes), sans le bruit (numéros de page, en-têtes répétés).
 * Logique pure, testée dans pdfMarkdown.test.ts.
 */

/** Un morceau de texte : position (y vers le haut, comme en PDF), taille de police, fin de ligne. */
export type PdfItem = { str: string; x: number; y: number; w: number; size: number; eol?: boolean };
type Line = { text: string; size: number; y: number; x: number; end: number };

const BULLET = /^\s*(?:[•▪◦●○■□➢►‣⁃∙·*–-]\s+|[\uf000-\uf0ff]\s*)(?=\S)/u;
const NUMBERED = /^\s*(\d{1,3}|[a-z])[.)]\s+/i;
const PAGE_NUM = /^\s*(page\s*)?\d{1,4}(\s*(\/|sur|of|de)\s*\d{1,4})?\s*$/i;

/** Regroupe les morceaux d'une page en lignes, dans l'ordre du document. */
export function toLines(items: PdfItem[]): Line[] {
  const lines: Line[] = [];
  let cur: (Line & { end: number; weights: Map<number, number> }) | null = null;
  const flush = () => {
    if (!cur) return;
    const text = cur.text.replace(/\s+/g, " ").trim();
    if (text) {
      // Taille dominante de la ligne (pondérée par le nombre de caractères)
      const size = [...cur.weights.entries()].sort((a, b) => b[1] - a[1])[0][0];
      lines.push({ text, size, y: cur.y, x: cur.x, end: cur.end });
    }
    cur = null;
  };
  for (const it of items) {
    if (!it.str) { if (it.eol) flush(); continue; }
    const size = Math.round(it.size * 10) / 10;
    if (cur && Math.abs(it.y - cur.y) > Math.max(size, cur.size) * 0.5) flush();
    if (!cur) {
      cur = { text: it.str, size, y: it.y, x: it.x, end: it.x + it.w, weights: new Map([[size, it.str.length]]) };
    } else {
      const gap = it.x - cur.end;
      const space = gap > size * 0.15 && !/\s$/.test(cur.text) && !/^\s/.test(it.str) ? " " : "";
      cur.text += space + it.str;
      cur.end = it.x + it.w;
      cur.weights.set(size, (cur.weights.get(size) || 0) + it.str.length);
    }
    if (it.eol) flush();
  }
  flush();
  return lines;
}

/** Taille du texte courant : celle qui porte le plus de caractères dans tout le document. */
export function bodySize(pages: Line[][]): number {
  const w = new Map<number, number>();
  for (const l of pages.flat()) w.set(l.size, (w.get(l.size) || 0) + l.text.length);
  return [...w.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;
}

/** Lignes répétées tout en haut ou tout en bas de la plupart des pages (en-têtes, pieds de page). */
/** Clé de comparaison : les chiffres ne sont ignorés que sur les petites lignes (« Page 3 »), jamais sur le contenu. */
const edgeKey = (l: Line, body: number) => (l.size < body - 0.5 && l.text.length <= 80 ? l.text.replace(/\d+/g, "#") : l.text);

function repeatedEdges(pages: Line[][], body: number): Set<string> {
  if (pages.length < 3) return new Set();
  const count = new Map<string, number>();
  for (const all of pages) {
    // Par position, pas par ordre : certains PDF écrivent l'en-tête après le contenu.
    // Seulement la ligne la plus haute et la plus basse : sur une page courte, le contenu ne doit pas y passer.
    const p = all.filter((l) => !PAGE_NUM.test(l.text));
    if (!p.length) continue;
    const top = p.reduce((a, b) => (b.y > a.y ? b : a)), bottom = p.reduce((a, b) => (b.y < a.y ? b : a));
    const edges = new Set([top, bottom].map((l) => edgeKey(l, body)));
    edges.forEach((t) => count.set(t, (count.get(t) || 0) + 1));
  }
  return new Set([...count].filter(([, n]) => n >= Math.max(3, pages.length * 0.5)).map(([t]) => t));
}

function headingLevel(size: number, body: number, text: string): number {
  if (text.length > 120 || /[.,;:]$/.test(text)) return 0;
  const r = size / body;
  return r >= 1.6 ? 1 : r >= 1.3 ? 2 : r >= 1.12 ? 3 : 0;
}

/** Du texte des pages au Markdown. */
export function pdfToMarkdown(pagesItems: PdfItem[][]): string {
  const pages = pagesItems.map(toLines);
  const body = bodySize(pages);
  const noise = repeatedEdges(pages, body);
  const out: string[] = [];
  let para = "", paraSize = 0, lastY = 0;

  const endPara = () => { if (para) out.push(para); para = ""; };

  for (const all of pages) {
    const page = all.filter((l) => !PAGE_NUM.test(l.text) && !noise.has(edgeKey(l, body)));
    // Marges du texte courant de la page : pour repérer une ligne courte (fin voulue) ou en retrait (liste)
    const bodyLines = page.filter((l) => Math.abs(l.size - body) < 0.6);
    const left = Math.min(...bodyLines.map((l) => l.x)), right = Math.max(...bodyLines.map((l) => l.end));
    const short = (l: Line) => bodyLines.length > 1 && l.end < left + (right - left) * 0.75;
    const indented = (l: Line) => bodyLines.length > 1 && l.x > left + l.size * 1.2;
    // Liste sans puce écrite (puces dessinées) : au moins deux lignes courtes, en retrait, au même endroit
    const listy = (i: number) => {
      const l = page[i];
      if (!indented(l) || !short(l)) return false;
      return [page[i - 1], page[i + 1]].some((n) => n && Math.abs(n.x - l.x) < 2 && indented(n) && short(n) && Math.abs(n.size - l.size) < 0.6);
    };
    lastY = Infinity;
    let prev: Line | null = null;
    page.forEach((l, i) => {
      const level = headingLevel(l.size, body, l.text);
      const gap = lastY - l.y; // distance verticale avec la ligne précédente
      lastY = l.y;
      const after = prev;
      prev = l;
      if (level) { endPara(); out.push(`${"#".repeat(level)} ${l.text}`); return; }
      const bullet = BULLET.exec(l.text), numbered = NUMBERED.exec(l.text);
      if (bullet || numbered || listy(i)) {
        endPara();
        para = bullet ? `- ${l.text.slice(bullet[0].length).trim()}` : numbered ? l.text.trim() : `- ${l.text}`;
        paraSize = l.size;
        return;
      }
      const newPara = !para || Math.abs(l.size - paraSize) > 0.5 || gap > l.size * 1.75 || gap < 0 || (!!after && short(after) && !/-$/.test(para));
      if (newPara) { endPara(); para = l.text; paraSize = l.size; return; }
      // Même paragraphe : on recolle, y compris les mots coupés par un trait d'union
      if (/\p{L}-$/u.test(para) && /^\p{Ll}/u.test(l.text)) para = para.slice(0, -1) + l.text;
      else para += " " + l.text;
    });
    endPara();
  }
  return out.map((b, i) => (i ? (/^- /.test(b) && /^- /.test(out[i - 1]) ? "\n" : "\n\n") : "") + b).join("").replace(/\n{3,}/g, "\n\n").trim();
}

/** Estimation grossière du nombre de jetons qu'une IA comptera (environ 4 caractères par jeton). */
export const tokenEstimate = (text: string) => Math.max(1, Math.round(text.length / 4));
