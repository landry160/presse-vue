// Après « next build » : pose dans chaque page de out/ une politique de sécurité du contenu (CSP) en balise meta,
// parce que GitHub Pages ne permet pas d'en-têtes. Aucun script en ligne n'est autorisé en bloc ('unsafe-inline') :
// chacun des scripts que Next.js écrit dans la page (et celui du thème, layout.tsx) l'est par son empreinte SHA-256,
// calculée ici, page par page. Un script injecté n'a donc pas d'empreinte connue et ne s'exécute pas.
//
// Ce que l'app fait vraiment, et que la politique laisse passer :
//   - img-src blob: data: : les images collées (adresses blob:) et leurs miniatures ;
//     https: : les images d'un contenu Word ou web collé, montré dans un cadre isolé (srcdoc) qui hérite de cette CSP ;
//   - media-src blob: : une vidéo ou un son collé ;
//   - frame-src blob: : un PDF collé s'affiche dans un cadre (adresse blob:) ; le lecteur PDF du navigateur s'y
//     affiche aussi avec object-src 'none' (vérifié dans Chrome et Edge le 4 déc. 2026) ;
//   - style-src 'unsafe-inline' : les styles posés par React et ceux du contenu collé (pas de script possible par là).
// frame-ancestors est ignoré dans une balise meta (il faudrait un en-tête) : gardé pour le jour où le site en aura.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = "out";
const ANCRE = '<meta charSet="utf-8"/>';
const SCRIPT_EN_LIGNE = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

const politique = (empreintes) =>
  [
    "default-src 'self'",
    `script-src 'self' ${empreintes.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "media-src 'self' blob:",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "font-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

const pages = [];
const parcourir = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) parcourir(p);
    else if (n.endsWith(".html")) pages.push(p);
  }
};
parcourir(OUT);
if (!pages.length) throw new Error(`csp : aucune page dans ${OUT}/ (lancer après next build)`);

let total = 0;
for (const page of pages) {
  const html = readFileSync(page, "utf8");
  if (html.includes('http-equiv="Content-Security-Policy"')) throw new Error(`csp : ${page} a déjà une CSP`);
  if (!html.includes(ANCRE)) throw new Error(`csp : « ${ANCRE} » introuvable dans ${page} : la CSP doit venir avant tout script`);
  const empreintes = new Set();
  for (const [, code] of html.matchAll(SCRIPT_EN_LIGNE)) {
    if (code.trim()) empreintes.add(`'sha256-${createHash("sha256").update(code, "utf8").digest("base64")}'`);
  }
  const balises = `<meta http-equiv="Content-Security-Policy" content="${politique([...empreintes].sort())}"/><meta name="referrer" content="strict-origin-when-cross-origin"/>`;
  writeFileSync(page, html.replace(ANCRE, ANCRE + balises));
  total += empreintes.size;
}
console.log(`csp : ${pages.length} page(s), ${total} script(s) en ligne autorisés par empreinte`);
