import { describe, expect, it } from "vitest";
import { pdfToMarkdown, toLines, type PdfItem } from "./pdfMarkdown";

/** Fabrique une ligne de PDF : un morceau par mot, comme pdf.js le fait souvent. */
function line(text: string, y: number, size = 11, x = 72): PdfItem[] {
  let cx = x;
  return text.split(" ").map((word, i, all) => {
    const it = { str: word, x: cx, y, w: word.length * size * 0.5, size, eol: i === all.length - 1 };
    cx += it.w + size * 0.3;
    return it;
  });
}

describe("toLines", () => {
  it("recolle les mots d'une même ligne avec des espaces", () => {
    expect(toLines(line("Bulletin cumulatif officiel", 700)).map((l) => l.text)).toEqual(["Bulletin cumulatif officiel"]);
  });
});

describe("pdfToMarkdown", () => {
  it("reconnaît un titre à sa taille de police", () => {
    const md = pdfToMarkdown([[...line("Sommaire", 720, 20), ...line("Le programme est actif.", 690)]]);
    expect(md).toBe("# Sommaire\n\nLe programme est actif.");
  });

  it("joint les lignes d'un paragraphe et recolle les mots coupés", () => {
    const md = pdfToMarkdown([[...line("Le régime coopératif alterne les ses-", 700), ...line("sions d'études et les stages.", 687)]]);
    expect(md).toBe("Le régime coopératif alterne les sessions d'études et les stages.");
  });

  it("sépare deux paragraphes quand l'écart vertical est grand", () => {
    const md = pdfToMarkdown([[...line("Premier paragraphe.", 700), ...line("Deuxième paragraphe.", 660)]]);
    expect(md).toBe("Premier paragraphe.\n\nDeuxième paragraphe.");
  });

  it("transforme les puces en liste Markdown", () => {
    const md = pdfToMarkdown([[...line("• 90 crédits obtenus", 700), ...line("• 15 crédits en cours", 687)]]);
    expect(md).toBe("- 90 crédits obtenus\n- 15 crédits en cours");
  });

  it("reconnaît une liste sans puce écrite : lignes courtes, en retrait, au même endroit", () => {
    const long = "Le texte courant occupe toute la largeur de la colonne jusqu'à la marge de droite.";
    const md = pdfToMarkdown([[...line(long, 700), ...line("Coller", 680, 11, 100), ...line("Recopier", 667, 11, 100), ...line(long, 640)]]);
    expect(md).toBe(`${long}\n\n- Coller\n- Recopier\n\n${long}`);
  });

  it("ne prend pas un nombre négatif pour une puce", () => {
    expect(pdfToMarkdown([line("-5 °C ce matin.", 700)])).toBe("-5 °C ce matin.");
  });

  it("garde deux lignes de contenu qui ne diffèrent que par un nombre", () => {
    const page = (n: number) => [...line(`Total de la page : ${n * 100} $`, 700)];
    expect(pdfToMarkdown([page(1), page(2), page(3)])).toContain("Total de la page : 200 $");
  });

  it("retire les numéros de page et les en-têtes répétés sur chaque page", () => {
    const page = (n: number) => [...line("Université de Sherbrooke", 780, 9), ...line(`Contenu de la page ${n}.`, 700), ...line(`Page ${n} sur 3`, 40, 9)];
    const md = pdfToMarkdown([page(1), page(2), page(3)]);
    expect(md).not.toContain("Université de Sherbrooke");
    expect(md).not.toMatch(/Page \d sur 3/);
    expect(md).toContain("Contenu de la page 2.");
  });
});
