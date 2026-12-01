/**
 * HTML (contenu Word ou web collé, document .docx converti par mammoth) → Markdown compact pour une IA.
 * Les images sont retirées (une image encodée dans le texte coûterait des milliers de jetons pour rien).
 */
import TurndownService from "turndown";
import { toMarkdown, type Grid } from "./transform";

type El = { querySelectorAll: (s: string) => ArrayLike<El>; children: ArrayLike<El>; nodeName: string; textContent: string | null; getAttribute?: (n: string) => string | null };

function tableGrid(table: El): Grid {
  return Array.from(table.querySelectorAll("tr")).map((tr) =>
    Array.from(tr.children).filter((c) => c.nodeName === "TD" || c.nodeName === "TH").map((c) => (c.textContent || "").replace(/\s+/g, " ").trim()));
}

let service: TurndownService | null = null;
function turndown(): TurndownService {
  if (service) return service;
  const td = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", codeBlockStyle: "fenced", emDelimiter: "*", strongDelimiter: "**" });
  td.remove(["style", "script", "noscript", "meta", "link", "head", "title", "iframe", "object"]);
  td.addRule("images", {
    filter: "img",
    replacement: (_c, node) => {
      const alt = ((node as unknown as El).getAttribute?.("alt") || "").trim();
      return alt ? `[Image : ${alt}]` : "";
    },
  });
  td.addRule("tables", {
    filter: "table",
    replacement: (_c, node) => {
      const md = toMarkdown(tableGrid(node as unknown as El));
      return md ? `\n\n${md}\n\n` : "";
    },
  });
  service = td;
  return td;
}

/** Puces de Word collées comme du texte (« · », « o », « § ») → vraie liste Markdown. */
const WORD_BULLET = /^[ \t]*[·•o§▪–]\s+(?=\S)/gm;

export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const md = turndown().turndown(body.replace(/<!--[\s\S]*?-->/g, ""));
  return md
    .replace(/\u00a0/g, " ")
    .replace(WORD_BULLET, "- ")
    .replace(/^(\s*)(-|\d+\.)[ \t]{2,}/gm, "$1$2 ") // « -   Coller » → « - Coller » : moins de jetons
    .replace(/[ \t]+$/gm, "")
    .replace(/^\s*\\?-?\s*$/gm, (m) => (m.trim() === "" ? "" : m))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
