/**
 * Affiche une valeur de cellule Excel comme Excel en français (Canada) :
 * « 15 % », « 1 800,00 $ », « 3 juin 2026 ». Le format vient du code de la cellule (ex. « 0.00% »).
 * Logique pure : aucune dépendance au navigateur.
 */

const LOCALE = "fr-CA";

/** Retire les textes entre guillemets, les caractères échappés et les crochets (couleurs, conditions). */
function bare(code: string): string {
  return code.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[[^\]]*\]/g, "");
}

/** Symbole monétaire du code : « $ », « € », « £ », ou celui d'un crochet « [$€-40C] ». */
function currencyOf(code: string): string | null {
  const bracket = /\[\$([^-\]]+)/.exec(code)?.[1];
  if (bracket) return bracket;
  const literal = /"([$€£])"|\\([$€£])/.exec(code);
  if (literal) return literal[1] || literal[2];
  const plain = bare(code);
  if (plain.includes("$")) return "$";
  if (plain.includes("€")) return "€";
  if (plain.includes("£")) return "£";
  return null;
}

const CURRENCY: Record<string, string> = { $: "CAD", "€": "EUR", "£": "GBP" };

/** Nombre de décimales demandées par un code : « 0.00 » → 2, « #,##0 » → 0. */
function decimalsOf(section: string): number {
  const m = /\.([0#?]+)/.exec(bare(section));
  return m ? m[1].length : 0;
}

export function isDateCode(code: string): boolean {
  const b = bare(code).toLowerCase();
  if (!b || b === "general" || /[0#?]/.test(b)) return false;
  return /[dmyhs]/.test(b);
}

/** Numéro de série Excel → date (UTC). Le calendrier 1904 décale de 1 462 jours. */
export function excelSerialToDate(serial: number, date1904 = false): Date {
  const days = serial + (date1904 ? 1462 : 0);
  return new Date(Math.round((days - 25569) * 86400000));
}

function formatDate(serial: number, code: string, date1904: boolean): string {
  const d = excelSerialToDate(serial, date1904);
  const b = bare(code).toLowerCase();
  const hasDate = /[dy]/.test(b) || /m{3,}/.test(b) || (/m/.test(b) && !/[hs]/.test(b));
  const hasTime = /[hs]/.test(b);
  const date = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  if (hasDate && hasTime) return `${date.format(d)} ${time.format(d)}`;
  if (hasTime) return time.format(d);
  return date.format(d);
}

/** Met en forme un nombre selon son code de format Excel. */
export function formatExcelNumber(v: number, code = "General", date1904 = false): string {
  if (!Number.isFinite(v)) return String(v);
  const sections = code.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  let section = sections[0] || "General";
  let paren = false;
  if (v < 0 && sections[1]) {
    section = sections[1];
    paren = bare(section).includes("(");
    v = Math.abs(v);
  } else if (v === 0 && sections[2]) {
    section = sections[2];
  }

  const plain = bare(section).trim();
  const wrap = (s: string) => (paren ? `(${s})` : s);

  if (!plain || plain.toLowerCase() === "general") {
    return wrap(new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 10, useGrouping: false }).format(v));
  }
  if (plain === "@") return String(v);
  if (isDateCode(section)) return formatDate(v, section, date1904);

  const dec = decimalsOf(section);
  if (/e[+-]/i.test(plain)) return wrap(v.toExponential(dec).replace(".", ",").replace("e", "E"));

  if (plain.includes("%")) {
    return wrap(new Intl.NumberFormat(LOCALE, { style: "percent", minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v));
  }

  const cur = currencyOf(section);
  const grouping = /[#0],[#0]/.test(plain);
  if (cur) {
    const iso = CURRENCY[cur];
    if (iso) {
      return wrap(new Intl.NumberFormat(LOCALE, { style: "currency", currency: iso, currencyDisplay: "narrowSymbol", minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v));
    }
    // Devise inconnue : nombre, puis le symbole tel quel
    return wrap(`${new Intl.NumberFormat(LOCALE, { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v)} ${cur}`);
  }

  return wrap(new Intl.NumberFormat(LOCALE, { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: grouping }).format(v));
}

/** Cellule telle que SheetJS la donne : t = type, v = valeur, z = code de format, w = texte anglais. */
export type RawCell = { t?: string; v?: unknown; z?: string | number; w?: string };

export function excelCellText(cell: RawCell | undefined, date1904 = false): string {
  if (!cell || cell.v == null) return "";
  switch (cell.t) {
    case "n": return formatExcelNumber(cell.v as number, typeof cell.z === "string" ? cell.z : "General", date1904);
    case "b": return cell.v ? "VRAI" : "FAUX";
    case "e": return cell.w || "#ERREUR";
    case "d": return formatDate(((cell.v as Date).getTime() / 86400000) + 25569, typeof cell.z === "string" ? cell.z : "d mmmm yyyy", false);
    default: return String(cell.v);
  }
}
