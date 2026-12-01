import { describe, expect, it } from "vitest";
import { arrowHead, cornerAt, dragCorner, moveRect, pixelBlockFor, rectFrom, roundRect } from "./annotate";

describe("rectFrom", () => {
  it("donne le même rectangle quel que soit le sens du glissé", () => {
    expect(rectFrom({ x: 50, y: 40 }, { x: 10, y: 10 }, 100, 100)).toEqual({ x: 10, y: 10, w: 40, h: 30 });
  });
  it("ne déborde jamais de l'image", () => {
    expect(rectFrom({ x: -20, y: 90 }, { x: 130, y: 120 }, 100, 100)).toEqual({ x: 0, y: 90, w: 100, h: 10 });
  });
});

describe("roundRect", () => {
  it("arrondit au pixel et garde au moins 1 px dans l'image", () => {
    expect(roundRect({ x: 99.6, y: 10.2, w: 0.1, h: 20.6 }, 100, 100)).toEqual({ x: 99, y: 10, w: 1, h: 21 });
  });
});

describe("rognage", () => {
  const r = { x: 10, y: 10, w: 50, h: 40 };
  it("trouve le coin sous le pointeur avec une tolérance", () => {
    expect(cornerAt(r, { x: 58, y: 52 }, 4)).toBe("se");
    expect(cornerAt(r, { x: 35, y: 30 }, 4)).toBeNull();
  });
  it("garde le coin opposé fixe quand on tire un coin", () => {
    expect(dragCorner(r, "nw", { x: 0, y: 5 }, 100, 100)).toEqual({ x: 0, y: 5, w: 60, h: 45 });
  });
  it("bloque le déplacement au bord de l'image", () => {
    expect(moveRect(r, 100, -100, 100, 100)).toEqual({ x: 50, y: 0, w: 50, h: 40 });
  });
});

describe("masquer", () => {
  it("utilise des blocs d'au moins 10 px, plus gros sur une grande image", () => {
    expect(pixelBlockFor(400, 300, { x: 0, y: 0, w: 20, h: 20 })).toBe(10);
    expect(pixelBlockFor(4000, 3000, { x: 0, y: 0, w: 20, h: 20 })).toBe(57);
  });
});

describe("arrowHead", () => {
  it("place la pointe au bout de la flèche et les ailes en arrière", () => {
    const [tip, a, b] = arrowHead(0, 0, 100, 0, 20);
    expect(tip).toEqual({ x: 100, y: 0 });
    expect(a.x).toBeLessThan(100);
    expect(b.x).toBeLessThan(100);
    expect(Math.sign(a.y)).toBe(-Math.sign(b.y));
  });
});
