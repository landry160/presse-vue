# Presse-Vue

**Collez, transformez, recopiez.** Une capture, une image copiée dans Word, du texte, un PDF, un classeur : appuyez sur `Ctrl + V` (ou `⌘ + V`), Presse-Vue l'affiche en grand, puis vous le transformez et le recopiez en un clic. Tout se passe sur votre appareil.

👉 **Essayer : https://landry160.github.io/presse-vue/**

![Aperçu de Presse-Vue](docs/apercu.png)

## Pourquoi

Sous Windows, une image copiée (dans Word, un PDF, une page web) reste « coincée » dans le presse-papiers : on ne peut la voir qu'en la collant dans une application qui accepte les images. Presse-Vue est cette application — sans installation, directement dans le navigateur.

## Fonctionnalités

**Voir**
- **Images** : zoom fluide à la molette ou au pincement, déplacement, plein écran, taille réelle.
- **Contenu Word / web** : aperçu avec mise en forme, texte brut, code HTML, rendu image quand Word le fournit.
- **Classeurs** (.xlsx, .xls, .ods, .csv) : un onglet par feuille, formats comme Excel en français (« 15 % », « 1 800,00 $ », « 3 juin 2026 »), colonnes vides et cachées retirées.
- **Fichiers** : PDF, vidéo, audio, texte ; collez, glissez-déposez ou « Choisir un fichier ».

**Transformer**
- **Extraire le texte d'une image** (français et anglais), sur l'appareil.
- **Modifier une capture** : rogner, flèche, rectangle, surligner, masquer (pixelisation), texte ; annuler / rétablir.
- **Taille et format** : PNG, JPEG ou WebP, sous un poids maximal (200 Ko à 2 Mo).
- **Convertir** : tableau ou feuille en CSV ou Markdown ; texte avec lignes jointes (copié d'un PDF), espaces nettoyés, casse.
- **Markdown pour l'IA** : un PDF, un Word, un classeur ou un contenu collé devient du Markdown compact (titres, listes, tableaux), à copier ou enregistrer en `.md`, avec une estimation des jetons.

Chaque transformation crée un nouvel élément, déjà recopié : l'original n'est jamais modifié.

**Retrouver**
- **Historique** local des 60 derniers éléments, regroupé par jour, avec **recherche** (sans accents) et **épingles** (jamais effacées).
- **App installable** et utilisable **hors ligne** après une première visite.
- Style cuivre sobre, thème Auto / Clair / Sombre, téléphone et ordinateur.

## Raccourcis

| Touche | Action |
|---|---|
| `Ctrl + V` | Coller |
| Molette / pincement | Zoomer |
| `0` / `1` | Ajuster à l'écran / taille réelle |
| `+` / `-` | Zoomer / dézoomer |
| `F` | Plein écran |
| `R` | Taille et format |
| `M` | Modifier l'image (rogner, annoter, masquer) |
| `E` | Extraire le texte de l'image |
| `P` | Épingler / retirer des épinglés |
| `/` | Rechercher dans l'historique |
| `↑` / `↓` | Élément précédent / suivant |
| `Échap` | Fermer la fenêtre ou quitter le plein écran |

## Confidentialité

Tout se passe dans votre navigateur. Rien n'est envoyé sur Internet : l'historique est gardé dans IndexedDB, sur votre appareil, et les moteurs de lecture (texte des images, PDF) sont servis par le site lui-même, sans CDN.

## Technique

- **Next.js 16** (App Router) en **export statique**, **React 19**, **TypeScript** strict, **Tailwind CSS 4** compilé au build, icônes `lucide-react`.
- Chargés seulement au besoin : SheetJS (classeurs), tesseract.js (texte des images), pdf.js (PDF), mammoth + turndown (Word et HTML vers Markdown). `scripts/copier-moteurs.mjs` copie leurs fichiers dans `public/` avant `dev` et `build`.
- Logique pure dans `src/lib`, testée par **Vitest** (`npm test`).
- La visionneuse d'image (`src/lib/viewerEngine.ts`) pilote le zoom et le déplacement hors de React, dans une boucle `requestAnimationFrame` : aucun re-rendu pendant un geste.
- Déployé automatiquement sur GitHub Pages par GitHub Actions à chaque push sur `main`.

```
src/
  app/          layout (thème sans flash), page, styles et tokens
  components/   un composant par bloc d'interface
  hooks/        useTheme
  lib/          logique pure : import du presse-papiers, images, stockage, visionneuse
source/         version d'origine en un seul fichier HTML
```

## Lancer en local

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # site statique dans out/
```

---

Fait par [Landry Tchouela](https://github.com/landry160).
