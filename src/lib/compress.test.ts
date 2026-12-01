import { describe, expect, it } from "vitest";
import { fitUnder, Q_MAX } from "./compress";

// Encodeurs simulés : le poids suit la surface, et la qualité pour les formats avec perte
const jpeg = (base: number) => async (scale: number, q: number) => Math.round(base * scale * scale * (0.2 + q));
const png = (base: number) => async (scale: number) => Math.round(base * scale * scale);

describe("fitUnder", () => {
  it("garde la qualité maximale quand l'image tient déjà sous le poids", async () => {
    const r = await fitUnder(jpeg(100_000), 500_000, true);
    expect(r).toMatchObject({ scale: 1, quality: Q_MAX, fits: true });
  });

  it("baisse d'abord la qualité, sans réduire la taille, quand c'est suffisant", async () => {
    const r = await fitUnder(jpeg(1_000_000), 900_000, true); // tient jusqu'à q = 0,7
    expect(r.fits).toBe(true);
    expect(r.scale).toBe(1);
    expect(r.bytes).toBeLessThanOrEqual(900_000);
    expect(r.quality).toBeGreaterThan(0.65);
    expect(r.quality).toBeLessThanOrEqual(0.7);
  });

  it("réduit la taille quand la qualité minimale ne suffit pas", async () => {
    const r = await fitUnder(jpeg(4_000_000), 500_000, true);
    expect(r.fits).toBe(true);
    expect(r.scale).toBeLessThan(1);
    expect(r.bytes).toBeLessThanOrEqual(500_000);
  });

  it("pour un PNG (sans perte), ne joue que sur la taille", async () => {
    const r = await fitUnder(png(2_000_000), 500_000, false);
    expect(r.fits).toBe(true);
    expect(r.quality).toBe(1);
    expect(r.bytes).toBeLessThanOrEqual(500_000);
    expect(r.scale).toBeGreaterThan(0.4); // pas de réduction excessive : √(0,25) ≈ 0,5
  });

  it("dit honnêtement quand c'est impossible", async () => {
    const r = await fitUnder(png(2_000_000), 10, false);
    expect(r.fits).toBe(false);
  });
});
