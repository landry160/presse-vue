import { describe, expect, it } from "vitest";
import { excelCellText, excelSerialToDate, formatExcelNumber, isDateCode } from "./excelFormat";

// Intl met des espaces insécables (fines ou non) : on compare avec des espaces simples.
const n = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const fmt = (v: number, code?: string) => n(formatExcelNumber(v, code));

describe("formatExcelNumber : comme Excel en français", () => {
  it("affiche un taux au format pourcentage en « 15 % », pas « 0,15 »", () => {
    expect(fmt(0.15, "0%")).toBe("15 %");
  });
  it("garde les décimales demandées par le pourcentage", () => {
    expect(fmt(0.155, "0.0%")).toBe("15,5 %");
  });
  it("affiche un montant en dollars avec le symbole après le nombre", () => {
    expect(fmt(1800, '"$"#,##0.00')).toBe("1 800,00 $");
  });
  it("reconnaît une devise donnée entre crochets", () => {
    expect(fmt(1800, "#,##0.00 [$€-40C]")).toBe("1 800,00 €");
  });
  it("sépare les milliers par une espace quand le code le demande", () => {
    expect(fmt(1234567, "#,##0")).toBe("1 234 567");
  });
  it("arrondit au nombre de décimales du code", () => {
    expect(fmt(3.14159, "0.00")).toBe("3,14");
  });
  it("n'ajoute pas de séparateur de milliers au format Standard, comme Excel", () => {
    expect(fmt(1800, "General")).toBe("1800");
    expect(fmt(0.15, "General")).toBe("0,15");
  });
  it("met un négatif entre parenthèses quand la deuxième section le demande", () => {
    expect(fmt(-5, "#,##0;(#,##0)")).toBe("(5)");
  });
  it("affiche une date à partir de son numéro de série", () => {
    expect(fmt(46176, "d mmm yyyy")).toBe("3 juin 2026");
  });
});

describe("isDateCode", () => {
  it("distingue un code de date d'un code de nombre", () => {
    expect(isDateCode("yyyy-mm-dd")).toBe(true);
    expect(isDateCode("0.00")).toBe(false);
    expect(isDateCode("[Red]0.00")).toBe(false);
    expect(isDateCode("General")).toBe(false);
  });
});

describe("excelSerialToDate", () => {
  it("tient compte du calendrier 1904 des vieux fichiers Mac", () => {
    expect(excelSerialToDate(46176).toISOString().slice(0, 10)).toBe("2026-06-03");
    expect(excelSerialToDate(46176 - 1462, true).toISOString().slice(0, 10)).toBe("2026-06-03");
  });
});

describe("excelCellText", () => {
  it("traduit les booléens et laisse le texte tel quel", () => {
    expect(excelCellText({ t: "b", v: true })).toBe("VRAI");
    expect(excelCellText({ t: "s", v: "Épargnes" })).toBe("Épargnes");
  });
  it("rend vide une cellule absente ou sans valeur", () => {
    expect(excelCellText(undefined)).toBe("");
    expect(excelCellText({ t: "z" })).toBe("");
  });
  it("utilise le code de format de la cellule", () => {
    expect(n(excelCellText({ t: "n", v: 0.2, z: "0%" }))).toBe("20 %");
  });
});
