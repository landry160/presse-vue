/**
 * Lecture du texte d'une image, entièrement dans le navigateur (tesseract.js, français + anglais).
 * Les fichiers du moteur sont servis par le site (public/ocr, voir scripts/copier-ocr.mjs) : rien ne part sur Internet.
 */
import type { Worker } from "tesseract.js";
import { cleanSpaces } from "./transform";

export type OcrProgress = { stage: "prepare" | "read"; progress: number };

let workerP: Promise<Worker> | null = null;
let report: ((p: OcrProgress) => void) | null = null;

const asset = (p: string) => new URL(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/ocr/${process.env.NEXT_PUBLIC_OCR_VER}/${p}`, location.href).href;

function getWorker(): Promise<Worker> {
  if (!workerP) {
    workerP = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      return createWorker(["fra", "eng"], OEM.LSTM_ONLY, {
        workerPath: asset("worker.min.js"),
        corePath: asset("core"),
        langPath: asset("lang"),
        logger: (m: { status: string; progress: number }) =>
          report?.({ stage: m.status === "recognizing text" ? "read" : "prepare", progress: m.progress || 0 }),
      });
    })();
    workerP.catch(() => { workerP = null; });
  }
  return workerP;
}

/** Les petites captures se lisent mal : on les agrandit (×2) avant la lecture. */
async function prepare(img: Blob): Promise<Blob | HTMLCanvasElement> {
  const bmp = await createImageBitmap(img);
  const k = Math.max(bmp.width, bmp.height) < 1400 ? 2 : 1;
  if (k === 1) { bmp.close(); return img; }
  const c = document.createElement("canvas");
  c.width = bmp.width * k; c.height = bmp.height * k;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/**
 * Lit le texte de l'image. Rejette avec une AbortError si on annule.
 * Annuler ne coupe pas le moteur (le couper en plein démarrage le fait planter) : le résultat est ignoré,
 * et le moteur reste prêt pour la lecture suivante.
 */
export async function readText(img: Blob, onProgress: (p: OcrProgress) => void, signal: AbortSignal): Promise<string> {
  report = onProgress;
  onProgress({ stage: "prepare", progress: 0 });
  let fail = () => {};
  const aborted = new Promise<never>((_, reject) => {
    fail = () => reject(new DOMException("Lecture annulée", "AbortError"));
  });
  aborted.catch(() => {}); // évite une erreur orpheline si l'annulation arrive après la fin
  signal.addEventListener("abort", fail, { once: true });
  if (signal.aborted) fail();
  try {
    const work = (async () => {
      const [worker, input] = await Promise.all([getWorker(), prepare(img)]);
      const { data } = await worker.recognize(input);
      return cleanSpaces(data.text || "");
    })();
    return await Promise.race([work, aborted]);
  } finally {
    signal.removeEventListener("abort", fail);
    report = null;
  }
}
