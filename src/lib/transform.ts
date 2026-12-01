/**
 * Conversions pures (sans navigateur) : tableaux → CSV ou Markdown, nettoyage de texte.
 * Chaque conversion de l'app passe par ici, d'où les tests dans transform.test.ts.
 */

export type Grid = string[][];

/** Retire les lignes et colonnes vides du bord (droite et bas), et égalise la largeur des lignes. */
export function trimGrid(rows: Grid): Grid {
  const r = rows.map((row) => row.map((c) => c ?? ""));
  while (r.length && r[r.length - 1].every((c) => !c.trim())) r.pop();
  const width = r.reduce((n, row) => {
    let w = row.length;
    while (w > 0 && !row[w - 1].trim()) w--;
    return Math.max(n, w);
  }, 0);
  return r.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ""));
}

/** CSV standard (RFC 4180) : guillemets autour des cellules qui contiennent , " ou un retour de ligne. */
export function toCSV(rows: Grid, sep = ","): string {
  const esc = (c: string) => (c.includes(sep) || /["\r\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
  return trimGrid(rows).map((row) => row.map(esc).join(sep)).join("\r\n");
}

const NUMERIC = /^[-+(]?\s*[$€£]?\s*[\d\s\u00a0\u202f]+([.,]\d+)?\s*(%|\$|€|£)?\)?$/;

/** Tableau Markdown : la première ligne sert d'en-tête ; colonnes de nombres alignées à droite. */
export function toMarkdown(rows: Grid): string {
  const g = trimGrid(rows);
  if (!g.length || !g[0].length) return "";
  const esc = (c: string) => c.replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>").trim();
  const [head, ...body] = g;
  const align = head.map((_, i) => {
    const vals = body.map((r) => r[i].trim()).filter(Boolean);
    return vals.length > 0 && vals.every((v) => NUMERIC.test(v)) ? "---:" : "---";
  });
  const line = (r: string[]) => `| ${r.map(esc).join(" | ")} |`;
  return [line(head), `| ${align.join(" | ")} |`, ...body.map(line)].join("\n");
}

const BULLET = /^\s*([-*•▪◦–]|\d+[.)])\s+/;

/**
 * Joint les lignes coupées d'un paragraphe (texte copié d'un PDF ou lu dans une image).
 * Garde les paragraphes (ligne vide) et les listes ; recolle les mots coupés par un trait d'union.
 */
export function joinLines(text: string): string {
  const paragraphs = text.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  return paragraphs
    .map((p) => {
      const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
      let out = "";
      for (const l of lines) {
        if (!out) out = l;
        else if (BULLET.test(l)) out += "\n" + l;
        else if (/\p{L}-$/u.test(out) && /^\p{Ll}/u.test(l)) out = out.slice(0, -1) + l;
        else out += " " + l;
      }
      return out;
    })
    .filter(Boolean)
    .join("\n\n");
}

/** Espaces propres : espaces insécables et tabulations normalisés, fins de ligne nettes, au plus une ligne vide. */
export function cleanSpaces(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[\t\u00a0\u202f ]+/g, " ")
    .split("\n").map((l) => l.trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const toUpper = (t: string) => t.toLocaleUpperCase("fr-CA");
export const toLower = (t: string) => t.toLocaleLowerCase("fr-CA");

/** Majuscule au début de chaque phrase, le reste en minuscules. */
export function sentenceCase(text: string): string {
  return toLower(text).replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase("fr-CA"));
}
