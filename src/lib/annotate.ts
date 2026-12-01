/** Géométrie de l'éditeur d'image, en coordonnées de l'image (pixels réels). Logique pure, testée. */

export type Rect = { x: number; y: number; w: number; h: number };
export type Pt = { x: number; y: number };
export type Corner = "nw" | "ne" | "sw" | "se";

export type Shape =
  | { t: "arrow"; x1: number; y1: number; x2: number; y2: number; c: string }
  | { t: "rect"; x: number; y: number; w: number; h: number; c: string }
  | { t: "mark"; x: number; y: number; w: number; h: number; c: string }
  | { t: "pixel"; x: number; y: number; w: number; h: number }
  | { t: "text"; x: number; y: number; s: string; c: string };

export type Doc = { shapes: Shape[]; crop: Rect | null };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Rectangle à partir de deux points, quel que soit le sens du glissé, limité à l'image. */
export function rectFrom(a: Pt, b: Pt, W: number, H: number): Rect {
  const x1 = clamp(Math.min(a.x, b.x), 0, W), y1 = clamp(Math.min(a.y, b.y), 0, H);
  const x2 = clamp(Math.max(a.x, b.x), 0, W), y2 = clamp(Math.max(a.y, b.y), 0, H);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Rognage en pixels entiers, jamais vide, jamais hors de l'image. */
export function roundRect(r: Rect, W: number, H: number): Rect {
  const x = clamp(Math.round(r.x), 0, W - 1), y = clamp(Math.round(r.y), 0, H - 1);
  return { x, y, w: clamp(Math.round(r.w), 1, W - x), h: clamp(Math.round(r.h), 1, H - y) };
}

/** Coin du rognage sous le pointeur (tolérance en pixels de l'image). */
export function cornerAt(r: Rect, p: Pt, tol: number): Corner | null {
  const near = (x: number, y: number) => Math.abs(p.x - x) <= tol && Math.abs(p.y - y) <= tol;
  if (near(r.x, r.y)) return "nw";
  if (near(r.x + r.w, r.y)) return "ne";
  if (near(r.x, r.y + r.h)) return "sw";
  if (near(r.x + r.w, r.y + r.h)) return "se";
  return null;
}

export const inside = (r: Rect, p: Pt) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Tire un coin : le coin opposé reste fixe. */
export function dragCorner(r: Rect, c: Corner, p: Pt, W: number, H: number): Rect {
  const fixed = { x: c.includes("w") ? r.x + r.w : r.x, y: c.includes("n") ? r.y + r.h : r.y };
  return rectFrom(fixed, p, W, H);
}

/** Déplace le rognage sans le laisser sortir de l'image. */
export function moveRect(r: Rect, dx: number, dy: number, W: number, H: number): Rect {
  return { ...r, x: clamp(r.x + dx, 0, W - r.w), y: clamp(r.y + dy, 0, H - r.h) };
}

/** Épaisseurs proportionnelles à l'image : lisibles sur une petite capture comme sur une photo de 4000 px. */
export const lineWidthFor = (W: number, H: number) => Math.max(3, Math.round(Math.max(W, H) / 320));
export const textSizeFor = (W: number, H: number) => Math.max(16, Math.round(Math.max(W, H) / 36));
/** Blocs de pixelisation assez gros pour qu'un texte caché reste illisible. */
export const pixelBlockFor = (W: number, H: number, r: Rect) => Math.max(10, Math.round(Math.max(W, H) / 70), Math.round(Math.min(r.w, r.h) / 4));

/** Les trois points de la pointe de flèche (pointe en premier). */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, size: number): [Pt, Pt, Pt] {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 0.5;
  return [
    { x: x2, y: y2 },
    { x: x2 - size * Math.cos(a - s), y: y2 - size * Math.sin(a - s) },
    { x: x2 - size * Math.cos(a + s), y: y2 - size * Math.sin(a + s) },
  ];
}
