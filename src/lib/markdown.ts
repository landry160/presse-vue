/**
 * Fichiers → Markdown pour une IA, dans le navigateur. Les moteurs sont chargés seulement au besoin
 * et servis par le site (public/pdf) : rien ne part sur Internet.
 */
import { pdfToMarkdown, type PdfItem } from "./pdfMarkdown";
import { htmlToMarkdown } from "./htmlMarkdown";
import { toMarkdown, type Grid } from "./transform";

const asset = (p: string) => new URL(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/pdf/${process.env.NEXT_PUBLIC_PDF_VER}/${p}`, location.href).href;

export const isPdf = (mime = "", name = "") => mime === "application/pdf" || /\.pdf$/i.test(name);
export const isDocx = (mime = "", name = "") => /wordprocessingml/.test(mime) || /\.docx$/i.test(name);

import { MarkdownError } from "./markdownError";
export { MarkdownError };

export async function pdfFileToMarkdown(blob: Blob): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = asset("pdf.worker.min.mjs");
  const task = pdfjs.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    cMapUrl: asset("cmaps/"), cMapPacked: true,
    standardFontDataUrl: asset("standard_fonts/"),
    disableFontFace: true,
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy().catch(() => {});
    if ((e as Error)?.name === "PasswordException") throw new MarkdownError("Ce PDF est protégé par un mot de passe.");
    throw new MarkdownError("Ce PDF n'a pas pu être lu. Il est peut-être abîmé.");
  }
  try {
    const pages: PdfItem[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      pages.push(tc.items.flatMap((it) => ("str" in it ? [{
        str: it.str, x: it.transform[4], y: it.transform[5], w: it.width,
        size: Math.hypot(it.transform[2], it.transform[3]) || it.height, eol: it.hasEOL,
      }] : [])));
      page.cleanup();
    }
    const md = pdfToMarkdown(pages);
    if (!md) throw new MarkdownError("Ce PDF ne contient que des images, sans texte. Faites une capture d'une page, puis « Extraire le texte ».");
    return md;
  } finally {
    await task.destroy();
  }
}

export async function docxToMarkdown(blob: Blob): Promise<string> {
  const mammoth = (await import("mammoth")).default;
  try {
    const { value } = await mammoth.convertToHtml(
      { arrayBuffer: await blob.arrayBuffer() },
      // Images retirées : elles seraient encodées dans le texte et coûteraient des milliers de jetons
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    const md = htmlToMarkdown(value);
    if (!md) throw new MarkdownError("Ce document Word ne contient pas de texte.");
    return md;
  } catch (e) {
    if (e instanceof MarkdownError) throw e;
    throw new MarkdownError("Ce document Word n'a pas pu être lu. Il est peut-être protégé ou abîmé.");
  }
}

/** Toutes les feuilles d'un classeur, une section par feuille ; les feuilles vides sont sautées. */
export function workbookToMarkdown(title: string, sheets: { name: string; rows: Grid }[]): string {
  const parts = sheets.map((s) => ({ name: s.name, md: toMarkdown(s.rows) })).filter((s) => s.md);
  if (!parts.length) return "";
  return [`# ${title}`, ...parts.map((s) => (sheets.length > 1 ? `## ${s.name}\n\n${s.md}` : s.md))].join("\n\n");
}
