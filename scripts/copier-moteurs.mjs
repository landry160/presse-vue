// Copie dans public/ les moteurs lourds, pour les servir depuis le site : aucune requête vers un CDN,
// et l'app marche hors ligne une fois ces fichiers en cache.
// - public/ocr : lecture du texte des images (tesseract.js)
// - public/pdf : lecture des PDF (pdf.js : travailleur, tables de caractères, polices standard)
// Lancé automatiquement avant « npm run dev » et « npm run build ».
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const nm = (...p) => path.join(root, "node_modules", ...p);
const version = (pkg) => JSON.parse(fs.readFileSync(nm(pkg, "package.json"), "utf8")).version;
const OCR = version("tesseract.js"), PDF = version("pdfjs-dist");
// Dossiers versionnés (/ocr/7.0.0/…) : une mise à jour ne réutilise jamais un vieux fichier en cache
const out = (...p) => path.join(root, "public", "ocr", OCR, ...p);
const pdf = (...p) => path.join(root, "public", "pdf", PDF, ...p);

// Les anciennes versions (et l'ancienne disposition sans version) sont retirées
for (const [dir, keep] of [["ocr", OCR], ["pdf", PDF]]) {
  const d = path.join(root, "public", dir);
  if (fs.existsSync(d)) for (const e of fs.readdirSync(d)) if (e !== keep) fs.rmSync(path.join(d, e), { recursive: true, force: true });
}
const cmaps = nm("pdfjs-dist", "cmaps"), fonts = nm("pdfjs-dist", "standard_fonts");

const files = [
  [nm("tesseract.js", "dist", "worker.min.js"), out("worker.min.js")],
  // Mode « texte seulement » (LSTM) : le moteur choisit l'une de ces trois variantes selon le navigateur
  ...["tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js"]
    .map((f) => [nm("tesseract.js-core", f), out("core", f)]),
  // Données compactes de qualité (« best_int ») : français et anglais
  ...["fra", "eng"].map((l) => [nm("@tesseract.js-data", l, "4.0.0_best_int", `${l}.traineddata.gz`), out("lang", `${l}.traineddata.gz`)]),
  [nm("pdfjs-dist", "build", "pdf.worker.min.mjs"), pdf("pdf.worker.min.mjs")],
  ...fs.readdirSync(cmaps).map((f) => [path.join(cmaps, f), pdf("cmaps", f)]),
  ...fs.readdirSync(fonts).map((f) => [path.join(fonts, f), pdf("standard_fonts", f)]),
];

let copied = 0;
for (const [from, to] of files) {
  if (!fs.existsSync(from)) { console.error(`Fichier de moteur introuvable : ${from}`); process.exit(1); }
  const same = fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size;
  if (same) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied++;
}
console.log(`Moteurs (tesseract ${OCR}, pdf.js ${PDF}) : ${copied ? `${copied} fichier(s) copié(s)` : "déjà à jour"} dans public/ocr et public/pdf`);
