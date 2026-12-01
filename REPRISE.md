# Reprise : Presse-Vue

**Dernière séance : 1er décembre 2026.** Branche `dev`, poussée sur GitHub. `main` n'a pas bougé (rien n'est publié).

## Où on en est
- Lots L0 à L6 faits (voir `PLAN.md`) : refonte cuivre, Excel juste et conversions, texte des images, éditeur, taille et format, épingles / recherche / hors ligne, Markdown pour l'IA.
- L7 (finitions) : vérifications faites, relecture par l'agent `relecteur` à la fin de la séance.

## Pour reprendre
1. `npm install`, puis `npm run dev` (copie les moteurs dans `public/`), `npm test`.
2. Lire `VISION.md` (ce qui ne doit pas changer) et la fin de `PLAN.md`.

## Reste à faire
- Publication : fusionner `dev` dans `main` sur le « go » de Landry (GitHub Pages se déploie seul).
- Pistes notées, non commencées : lire le texte d'un PDF scanné (pages en image), recherche sur téléphone, recevoir un partage depuis une autre app.

## Pièges connus
- Les fichiers `public/ocr` et `public/pdf` ne sont pas dans Git : ils sont copiés par `scripts/copier-moteurs.mjs`.
- CSV : lu en texte brut volontairement (`raw: true`), sinon SheetJS transforme « 1234,5 » en 12345.
- pdf.js 6 : `task.destroy()` sur la tâche de chargement, pas sur le document.
