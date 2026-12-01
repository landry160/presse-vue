/**
 * Trouver comment faire tenir une image sous un poids donné.
 * D'abord la meilleure qualité possible à pleine taille ; sinon, on réduit la taille.
 * Logique pure : l'encodeur est passé en paramètre (testé avec un encodeur simulé).
 */

/** Encode à l'échelle (0–1) et à la qualité (0–1) données, et renvoie le poids en octets. */
export type Encoder = (scale: number, quality: number) => Promise<number>;
export type Fit = { scale: number; quality: number; bytes: number; fits: boolean };

export const Q_MAX = 0.92;
export const Q_MIN = 0.4; // en dessous, les artefacts deviennent visibles : on préfère réduire la taille
const MIN_SCALE = 0.05;

/** Plus grande qualité (lossy) qui tient sous maxBytes à cette échelle, ou null si même Q_MIN dépasse. */
async function bestQuality(encode: Encoder, scale: number, maxBytes: number): Promise<{ quality: number; bytes: number } | null> {
  const atMin = await encode(scale, Q_MIN);
  if (atMin > maxBytes) return null;
  let lo = Q_MIN, hi = Q_MAX, best = { quality: Q_MIN, bytes: atMin };
  const atMax = await encode(scale, Q_MAX);
  if (atMax <= maxBytes) return { quality: Q_MAX, bytes: atMax };
  for (let i = 0; i < 6; i++) {
    const mid = (lo + hi) / 2, bytes = await encode(scale, mid);
    if (bytes <= maxBytes) { best = { quality: mid, bytes }; lo = mid; } else hi = mid;
  }
  return best;
}

export async function fitUnder(encode: Encoder, maxBytes: number, lossy: boolean): Promise<Fit> {
  let scale = 1;
  let last: Fit = { scale: 1, quality: lossy ? Q_MAX : 1, bytes: Infinity, fits: false };
  for (let step = 0; step < 12 && scale >= MIN_SCALE; step++) {
    if (lossy) {
      const q = await bestQuality(encode, scale, maxBytes);
      if (q) return { scale, quality: q.quality, bytes: q.bytes, fits: true };
      last = { scale, quality: Q_MIN, bytes: await encode(scale, Q_MIN), fits: false };
    } else {
      const bytes = await encode(scale, 1);
      if (bytes <= maxBytes) return { scale, quality: 1, bytes, fits: true };
      last = { scale, quality: 1, bytes, fits: false };
    }
    // Le poids suit à peu près la surface : on vise directement la bonne échelle, avec une marge
    const target = scale * Math.sqrt(maxBytes / last.bytes) * 0.95;
    scale = Math.round(Math.min(scale * 0.9, target) * 1000) / 1000;
  }
  return last;
}
