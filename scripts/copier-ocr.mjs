// Copie dans public/ocr les fichiers de lecture du texte (tesseract.js), pour les servir depuis le site :
// aucune requête vers un CDN, et l'app peut lire le texte hors ligne une fois ces fichiers en cache.
// Lancé automatiquement avant « npm run dev » et « npm run build ».
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const nm = (...p) => path.join(root, "node_modules", ...p);
const out = (...p) => path.join(root, "public", "ocr", ...p);

const files = [
  [nm("tesseract.js", "dist", "worker.min.js"), out("worker.min.js")],
  // Mode « texte seulement » (LSTM) : le moteur choisit l'une de ces trois variantes selon le navigateur
  ...["tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js"]
    .map((f) => [nm("tesseract.js-core", f), out("core", f)]),
  // Données compactes de qualité (« best_int ») : français et anglais
  ...["fra", "eng"].map((l) => [nm("@tesseract.js-data", l, "4.0.0_best_int", `${l}.traineddata.gz`), out("lang", `${l}.traineddata.gz`)]),
];

let copied = 0;
for (const [from, to] of files) {
  if (!fs.existsSync(from)) { console.error(`Fichier de lecture du texte introuvable : ${from}`); process.exit(1); }
  const same = fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size;
  if (same) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied++;
}
console.log(`Lecture du texte : ${copied ? `${copied} fichier(s) copié(s)` : "fichiers déjà à jour"} dans public/ocr`);
