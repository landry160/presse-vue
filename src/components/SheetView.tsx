"use client";
import { useEffect, useMemo, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { fmtNum } from "@/lib/format";
import { excelCellText, type RawCell } from "@/lib/excelFormat";

const MAX_ROWS = 2000; // au-delà, le tableau devient lourd : on montre le début
const MAX_COLS = 200;
/** Nombre écrit dans un CSV (« 1234,5 », « 1 234.50 », « -12 ») : seulement pour l'aligner à droite, sans le transformer. */
const NUM_TEXT = /^[-+]?\d{1,3}([\s\u00a0\u202f.,]?\d{3})*([.,]\d+)?\s?[%$€]?$/;

type Cell = { text: string; num: boolean };
type Sheet = { name: string; rows: { n: number; cells: Cell[] }[]; cols: { c: number; letter: string; gap: boolean }[]; total: number; full: string[][] };
export type SheetGrid = { name: string; rows: string[][]; all: { name: string; rows: string[][] }[] };

/** Lit le classeur et prépare chaque feuille : texte formaté, colonnes vides et cachées retirées. */
async function readWorkbook(blob: Blob, text: boolean): Promise<Sheet[]> {
  const XLSX = await import("xlsx");
  const opts = { cellNF: true, cellDates: false, cellStyles: true };
  let wb;
  if (text) {
    // CSV / TSV : décodé ici en UTF-8 (repli Windows-1252), sinon SheetJS abîme les accents (« Ã‰picerie »)
    const buf = await blob.arrayBuffer();
    let str: string;
    try { str = new TextDecoder("utf-8", { fatal: true }).decode(buf); }
    catch { str = new TextDecoder("windows-1252").decode(buf); }
    // raw : valeurs gardées telles quelles ; sinon « 1234,5 » (virgule décimale) deviendrait 12345
    wb = XLSX.read(str.replace(/^\ufeff/, ""), { ...opts, type: "string", raw: true });
  } else {
    wb = XLSX.read(await blob.arrayBuffer(), { ...opts, type: "array" });
  }
  const date1904 = !!wb.Workbook?.WBProps?.date1904;
  return wb.SheetNames.map((sheetName) => {
    const name = text ? "Tableau" : sheetName;
    const ws = wb.Sheets[sheetName];
    if (!ws?.["!ref"]) return { name, rows: [], cols: [], total: 0, full: [] };
    const range = XLSX.utils.decode_range(ws["!ref"]);
    const hiddenCol = (c: number) => !!ws["!cols"]?.[c]?.hidden;
    const hiddenRow = (r: number) => !!ws["!rows"]?.[r]?.hidden;
    const lastCol = Math.min(range.e.c, range.s.c + MAX_COLS - 1);

    const raw: { n: number; cells: Cell[] }[] = [];
    let total = 0;
    for (let r = range.s.r; r <= range.e.r; r++) {
      if (hiddenRow(r)) continue;
      total++;
      if (raw.length >= MAX_ROWS) continue;
      const cells: Cell[] = [];
      for (let c = range.s.c; c <= lastCol; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })] as RawCell | undefined;
        const t = excelCellText(cell, date1904);
        cells.push({ text: t, num: cell?.t === "n" || (text && NUM_TEXT.test(t.trim())) });
      }
      raw.push({ n: r + 1, cells });
    }
    // Lignes vides en fin de feuille : retirées (seulement si toute la feuille est lue)
    if (total === raw.length) while (raw.length && raw[raw.length - 1].cells.every((x) => !x.text)) { raw.pop(); total--; }

    // Colonnes gardées : non cachées et non vides. « gap » marque un saut de lettres (C puis M).
    const keep: number[] = [];
    for (let i = 0; i <= lastCol - range.s.c; i++) {
      if (!hiddenCol(range.s.c + i) && raw.some((row) => row.cells[i]?.text)) keep.push(i);
    }
    const cols = keep.map((i, k) => ({ c: i, letter: XLSX.utils.encode_col(range.s.c + i), gap: k > 0 && i !== keep[k - 1] + 1 }));

    // Export (CSV, Markdown) : toute la feuille, sans limite ni ligne ou colonne cachée retirée ; seules les vides partent
    const full: string[][] = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const line: string[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) line.push(excelCellText(ws[XLSX.utils.encode_cell({ r, c })] as RawCell | undefined, date1904));
      if (line.some((t) => t.trim())) full.push(line);
    }
    const used = full.length ? full[0].map((_, c) => full.some((l) => l[c]?.trim())) : [];
    const fullRows = full.map((l) => l.filter((_, c) => used[c]));
    return { name, total, cols, full: fullRows, rows: raw.map((row) => ({ n: row.n, cells: keep.map((i) => row.cells[i]) })) };
  });
}

/** Aperçu d'un classeur (.xlsx, .xls, .ods, .csv) : un onglet par feuille, lu dans le navigateur. */
export function SheetView({ blob, text = false, onSheet }: { blob: Blob; text?: boolean; onSheet?: (g: SheetGrid | null) => void }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [error, setError] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    let on = true;
    readWorkbook(blob, text).then((s) => on && setSheets(s)).catch(() => on && setError(true));
    return () => { on = false; };
  }, [blob, text]);

  const cur = sheets?.[idx];
  const grid = useMemo<SheetGrid | null>(() => {
    if (!cur || !sheets) return null;
    // Lignes vides retirées : un tableau exporté plus compact
    return { name: cur.name, rows: cur.full, all: sheets.map((s) => ({ name: s.name, rows: s.full })) };
  }, [cur, sheets]);
  useEffect(() => { onSheet?.(grid); }, [grid, onSheet]);
  useEffect(() => () => onSheet?.(null), [onSheet]);

  if (error) return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div className="rounded-lg border border-border bg-card shadow-card p-6 max-w-sm text-center">
        <TriangleAlert className="w-6 h-6 mx-auto text-warn" />
        <p className="mt-3 font-medium">Ce classeur n&apos;a pas pu être lu.</p>
        <p className="mt-1 text-sm text-muted-foreground">Il est peut-être protégé par un mot de passe ou abîmé. Vous pouvez l&apos;enregistrer et l&apos;ouvrir dans Excel.</p>
      </div>
    </div>
  );

  if (!sheets || !cur) return (
    <div className="absolute inset-0 p-4 space-y-2" aria-label="Lecture du classeur">
      <div className="skel h-8 rounded-sm w-full" />
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="skel h-7 rounded-sm" style={{ width: `${92 - (i % 4) * 6}%` }} />)}
    </div>
  );

  const gapCls = "shadow-[inset_2px_0_0_var(--line-strong)]";
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto thin-scroll bg-card">
        {cur.rows.length === 0 || cur.cols.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Cette feuille est vide.</p>
        ) : (
          <table className="border-separate border-spacing-0 text-[13px] tabular">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-20 w-12 min-w-12 bg-background-2 border-b border-r border-border" />
                {cur.cols.map((col) => (
                  <th key={col.c} className={`sticky top-0 z-10 bg-background-2 border-b border-r border-border px-3 h-7 text-xs font-medium text-muted-foreground ${col.gap ? gapCls : ""}`}>{col.letter}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cur.rows.map((r) => (
                <tr key={r.n} className="hover:bg-hover">
                  <th className="sticky left-0 z-10 bg-background-2 border-b border-r border-border px-2 h-7 text-xs font-medium text-muted-foreground text-right">{r.n}</th>
                  {r.cells.map((cell, k) => (
                    <td key={cur.cols[k].c} className={`border-b border-r border-border px-3 h-7 max-w-[320px] truncate whitespace-nowrap ${cell.num ? "text-right" : ""} ${cur.cols[k].gap ? gapCls : ""}`} title={cell.text || undefined}>
                      {cell.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="shrink-0 flex items-center gap-3 border-t border-border bg-background-2 px-2 h-10">
        <div className="flex-1 min-w-0 flex gap-0.5 scroll-x" role="tablist" aria-label="Feuilles du classeur">
          {sheets.map((s, i) => (
            <button key={s.name + i} role="tab" aria-selected={i === idx} onClick={() => setIdx(i)}
              className={`shrink-0 h-8 px-3 rounded-sm text-[13px] font-medium transition-colors ${i === idx ? "bg-card text-accent-foreground shadow-card" : "text-muted-foreground hover:text-foreground hover:bg-hover"}`}>
              {s.name}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground tabular pr-2">
          {cur.total > MAX_ROWS ? `${fmtNum(MAX_ROWS)} premières lignes sur ${fmtNum(cur.total)}` : `${fmtNum(cur.total)} ligne${cur.total > 1 ? "s" : ""}`}
        </span>
      </div>
    </div>
  );
}
