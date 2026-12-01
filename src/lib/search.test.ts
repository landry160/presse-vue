import { describe, expect, it } from "vitest";
import { matches, ordered } from "./search";
import type { Item } from "./types";

const item = (p: Partial<Item>): Item => ({ id: Math.random().toString(36), createdAt: 0, kind: "text", ...p });

describe("matches", () => {
  it("ignore les accents et les majuscules", () => {
    expect(matches(item({ text: "Budget des Épargnes" }), "epargnes")).toBe(true);
  });
  it("exige que tous les mots soient présents, dans n'importe quel ordre", () => {
    const it1 = item({ text: "réunion du 3 juin sur le budget" });
    expect(matches(it1, "budget juin")).toBe(true);
    expect(matches(it1, "budget juillet")).toBe(false);
  });
  it("trouve un fichier par son type lisible et par son nom", () => {
    const f = item({ kind: "file", name: "mois de Juin.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    expect(matches(f, "excel")).toBe(true);
    expect(matches(f, "juin")).toBe(true);
  });
  it("garde tout quand la recherche est vide", () => {
    expect(matches(item({ text: "x" }), "   ")).toBe(true);
  });
});

describe("ordered", () => {
  it("met les épinglés en premier sans changer l'ordre des autres", () => {
    const a = item({ id: "a" }), b = item({ id: "b", pinned: true }), c = item({ id: "c" });
    expect(ordered([a, b, c]).map((i) => i.id)).toEqual(["b", "a", "c"]);
  });
});
