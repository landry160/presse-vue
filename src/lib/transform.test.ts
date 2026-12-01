import { describe, expect, it } from "vitest";
import { cleanSpaces, joinLines, sentenceCase, toCSV, toMarkdown, toUpper, trimGrid } from "./transform";

describe("trimGrid", () => {
  it("retire les lignes et colonnes vides du bas et de la droite", () => {
    expect(trimGrid([["a", "b", ""], ["c", "", ""], ["", "", ""]])).toEqual([["a", "b"], ["c", ""]]);
  });
});

describe("toCSV", () => {
  it("met entre guillemets les cellules avec virgule, guillemet ou retour de ligne", () => {
    const csv = toCSV([["Nom", "Note"], ["Dupont, Marie", 'dit "bonjour"'], ["Ligne\ndeux", "1 800,00 $"]]);
    expect(csv).toBe('Nom,Note\r\n"Dupont, Marie","dit ""bonjour"""\r\n"Ligne\ndeux","1 800,00 $"');
  });
  it("laisse intactes les cellules simples", () => {
    expect(toCSV([["a", "b"], ["1", "2"]])).toBe("a,b\r\n1,2");
  });
});

describe("toMarkdown", () => {
  it("échappe les barres verticales et transforme les retours de ligne", () => {
    const md = toMarkdown([["Col | A", "B"], ["x\ny", "z"]]);
    expect(md.split("\n")[0]).toBe("| Col \\| A | B |");
    expect(md.split("\n")[2]).toBe("| x<br>y | z |");
  });
  it("aligne à droite une colonne qui ne contient que des nombres", () => {
    const md = toMarkdown([["Catégorie", "Total"], ["Épicerie", "1 234,50 $"], ["Loisirs", "87,25 $"]]);
    expect(md.split("\n")[1]).toBe("| --- | ---: |");
  });
  it("rend une chaîne vide pour un tableau vide", () => {
    expect(toMarkdown([["", ""]])).toBe("");
  });
});

describe("joinLines : texte copié d'un PDF", () => {
  it("joint les lignes d'un même paragraphe", () => {
    expect(joinLines("La méthode consiste\nà découper le travail\nen lots.")).toBe("La méthode consiste à découper le travail en lots.");
  });
  it("garde la séparation entre paragraphes", () => {
    expect(joinLines("Premier\nparagraphe.\n\nDeuxième\nparagraphe.")).toBe("Premier paragraphe.\n\nDeuxième paragraphe.");
  });
  it("garde chaque puce sur sa ligne", () => {
    expect(joinLines("Liste :\n- un\n- deux")).toBe("Liste :\n- un\n- deux");
  });
  it("recolle un mot coupé par un trait d'union en fin de ligne", () => {
    expect(joinLines("génie infor-\nmatique")).toBe("génie informatique");
  });
});

describe("cleanSpaces", () => {
  it("normalise espaces insécables et tabulations, et réduit les lignes vides", () => {
    expect(cleanSpaces("a\u00a0\u00a0b\tc  \n\n\n\nd ")).toBe("a b c\n\nd");
  });
});

describe("casse", () => {
  it("met une majuscule au début de chaque phrase seulement", () => {
    expect(sentenceCase("BONJOUR. ÇA VA ? oui")).toBe("Bonjour. Ça va ? Oui");
  });
  it("met en majuscules avec les accents", () => {
    expect(toUpper("élève")).toBe("ÉLÈVE");
  });
});
