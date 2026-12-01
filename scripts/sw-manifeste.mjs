// Après le build : écrit dans out/sw.js la liste de tous les fichiers du site (pour l'usage hors ligne)
// et des noms de cache qui changent à chaque publication (les anciens sont alors supprimés).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else files.push(path.relative(out, p).split(path.sep).join("/"));
  }
};
walk(path.join(out, "_next", "static"));
for (const f of ["manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-icon.png"]) {
  if (fs.existsSync(path.join(out, f))) files.push(f);
}
const hash = crypto.createHash("sha256").update(files.sort().join("|")).digest("hex").slice(0, 10);
const version = (pkg) => JSON.parse(fs.readFileSync(path.join(root, "node_modules", pkg, "package.json"), "utf8")).version;

const swPath = path.join(out, "sw.js");
let sw = fs.readFileSync(swPath, "utf8");
const set = (from, to) => { if (!sw.includes(from)) { console.error(`sw.js : « ${from} » introuvable`); process.exit(1); } sw = sw.replace(from, to); };
set('const CACHE = "presse-vue-dev";', `const CACHE = "presse-vue-${hash}";`);
set('const MOTEURS = "presse-vue-moteurs-dev";', `const MOTEURS = "presse-vue-moteurs-${version("tesseract.js")}-${version("pdfjs-dist")}";`);
set("const PRECACHE = [];", `const PRECACHE = ${JSON.stringify(files)};`);
fs.writeFileSync(swPath, sw);
console.log(`Travailleur de service : ${files.length} fichiers mis en cache à l'installation (version ${hash})`);
