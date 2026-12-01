"use client";
import { useEffect, useMemo, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { fmtNum } from "@/lib/format";

type Sheet = { sheet: string; rows: unknown[][] };
const MAX_ROWS = 2000; // au-delà, le tableau devient lourd : on montre le début
const MAX_COLS = 100;

const numFmt = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 6 });
const dateFmt = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function cell(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return dateFmt.format(v);
  if (typeof v === "number") return numFmt.format(v);
  if (typeof v === "boolean") return v ? "VRAI" : "FAUX";
  return String(v);
}

/** A, B, …, Z, AA, AB… */
function colName(i: number): string {
  let s = "";
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

/** Aperçu d'un classeur Excel (.xlsx) : un onglet par feuille, lu dans le navigateur. */
export function SheetView({ blob }: { blob: Blob }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [error, setError] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        const all = await readXlsxFile(blob);
        if (on) setSheets(all.map((s) => ({ sheet: s.sheet, rows: s.data as unknown[][] })));
      } catch {
        if (on) setError(true);
      }
    })();
    return () => { on = false; };
  }, [blob]);

  const cur = sheets?.[idx];
  const view = useMemo(() => {
    if (!cur) return null;
    const rows = cur.rows.slice(0, MAX_ROWS);
    const cols = Math.min(MAX_COLS, rows.reduce((n, r) => Math.max(n, r.length), 0));
    return { rows, cols, total: cur.rows.length };
  }, [cur]);

  if (error) return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div className="rounded-lg border border-border bg-card shadow-card p-6 max-w-sm text-center">
        <TriangleAlert className="w-6 h-6 mx-auto text-warn" />
        <p className="mt-3 font-medium">Ce classeur n&apos;a pas pu être lu.</p>
        <p className="mt-1 text-sm text-muted-foreground">Il est peut-être protégé ou abîmé. Vous pouvez l&apos;enregistrer et l&apos;ouvrir dans Excel.</p>
      </div>
    </div>
  );

  if (!sheets || !view) return (
    <div className="absolute inset-0 p-4 space-y-2" aria-label="Lecture du classeur">
      <div className="skel h-8 rounded-sm w-full" />
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="skel h-7 rounded-sm" style={{ width: `${92 - (i % 4) * 6}%` }} />)}
    </div>
  );

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto thin-scroll bg-card">
        {view.rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Cette feuille est vide.</p>
        ) : (
          <table className="border-separate border-spacing-0 text-[13px] tabular">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-20 w-12 min-w-12 bg-background-2 border-b border-r border-border" />
                {Array.from({ length: view.cols }, (_, c) => (
                  <th key={c} className="sticky top-0 z-10 bg-background-2 border-b border-r border-border px-3 h-7 text-xs font-medium text-muted-foreground">{colName(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r, i) => (
                <tr key={i} className="hover:bg-hover">
                  <th className="sticky left-0 z-10 bg-background-2 border-b border-r border-border px-2 h-7 text-xs font-medium text-muted-foreground text-right">{i + 1}</th>
                  {Array.from({ length: view.cols }, (_, c) => {
                    const v = r[c];
                    return (
                      <td key={c} className={`border-b border-r border-border px-3 h-7 max-w-[320px] truncate whitespace-nowrap ${typeof v === "number" ? "text-right" : ""}`} title={cell(v) || undefined}>
                        {cell(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="shrink-0 flex items-center gap-3 border-t border-border bg-background-2 px-2 h-10">
        <div className="flex-1 min-w-0 flex gap-0.5 scroll-x" role="tablist" aria-label="Feuilles du classeur">
          {sheets.map((s, i) => (
            <button key={s.sheet + i} role="tab" aria-selected={i === idx} onClick={() => setIdx(i)}
              className={`shrink-0 h-8 px-3 rounded-sm text-[13px] font-medium transition-colors ${i === idx ? "bg-card text-accent-foreground shadow-card" : "text-muted-foreground hover:text-foreground hover:bg-hover"}`}>
              {s.sheet}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-xs text-muted-foreground tabular pr-2">
          {view.total > MAX_ROWS ? `${fmtNum(MAX_ROWS)} premières lignes sur ${fmtNum(view.total)}` : `${fmtNum(view.total)} ligne${view.total > 1 ? "s" : ""}`}
        </span>
      </div>
    </div>
  );
}
