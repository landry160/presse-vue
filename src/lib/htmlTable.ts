import type { Grid } from "./transform";

/** Le plus grand tableau d'un contenu HTML collé (Excel, Word, page web), en grille de textes. Navigateur seulement. */
export function htmlTableGrid(html: string): Grid | null {
  if (!/<table/i.test(html)) return null;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const tables = [...doc.querySelectorAll("table")];
  if (!tables.length) return null;
  const biggest = tables.reduce((a, b) => (b.rows.length * (b.rows[0]?.cells.length || 1) > a.rows.length * (a.rows[0]?.cells.length || 1) ? b : a));
  const grid: Grid = [];
  for (const row of biggest.rows) {
    const line: string[] = [];
    for (const cell of row.cells) {
      const text = (cell.textContent || "").replace(/\s+/g, " ").trim();
      line.push(text);
      for (let k = 1; k < (cell.colSpan || 1); k++) line.push(""); // cellules fusionnées : la grille reste alignée
    }
    grid.push(line);
  }
  return grid.some((r) => r.some(Boolean)) ? grid : null;
}
