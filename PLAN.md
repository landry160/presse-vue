# Plan : Presse-Vue « coller → transformer → recopier »

Pile : Next.js 16 (export statique) · React 19 · TypeScript strict · Tailwind 4 · Vitest · Branche de travail : `dev` · Publication : GitHub Pages, seulement sur « go » (fusion dans `main`)
Statuts : [ ] à faire · [~] en cours · [x] fait (date)

## L0 · Refonte cuivre et aperçu Excel [x] (2026-12-01)

## L1 · Excel juste et conversions [x] (2026-12-01)
**Objectif** : un classeur s'affiche comme dans Excel en français ; un tableau ou un texte se convertit et se recopie en un clic.
**Critères d'acceptation**
- [x] Une cellule « 0,15 » au format pourcentage s'affiche « 15 % » ; un montant en dollars « 1 800,00 $ » ; une date « 3 juin 2026 ».
- [x] Les colonnes entièrement vides sont masquées ; les en-têtes gardent leurs vraies lettres (C puis M).
- [x] Les fichiers .xls, .ods et .csv s'affichent aussi en tableau.
- [x] Menu « Convertir » : feuille ou tableau collé → CSV ou Markdown ; texte → lignes jointes, espaces nettoyés, MAJUSCULES, minuscules, Majuscule en début de phrase ; contenu Word → texte sans mise en forme.
- [x] Chaque conversion crée un élément, le sélectionne et le recopie ; une notification le dit.
**Tests prévus** : Vitest sur `lib/transform.ts` (CSV avec guillemets et retours de ligne, Markdown avec barres verticales, lignes jointes d'un PDF, casse) et `lib/excelFormat.ts` (pourcentage, dollar, décimales, milliers, général).

## L2 · Extraire le texte d'une image [x] (2026-12-01)
**Objectif** : sur une image, « Extraire le texte » donne un élément Texte, déjà recopié.
**Critères d'acceptation**
- [x] Fonctionne sur une capture en français et en anglais, sans aucune requête hors du site.
- [x] Barre de progression claire (« Préparation… », « Lecture du texte… 45 % »), annulable.
- [x] Aucun texte trouvé : message clair, pas d'élément vide.
- [x] Les fichiers de lecture sont copiés dans `public/ocr` au build (non versionnés).
**Tests prévus** : bout en bout Playwright sur une image de texte générée.

## L3 · Modifier une capture [x] (2026-12-01)
**Objectif** : éditeur plein écran : rogner, flèche, rectangle, surligner, masquer, texte ; annuler / rétablir ; « Terminer » ajoute l'image et la recopie.
**Critères d'acceptation**
- [x] Les six outils marchent à la souris et au doigt ; raccourcis C F R S M T ; Ctrl + Z / Ctrl + Y.
- [x] Le résultat garde la pleine résolution de la zone rognée.
- [x] Masquer pixelise à gros blocs, illisible.
- [x] Quitter avec des changements demande confirmation.
**Tests prévus** : capture de l'éditeur avec chaque outil ; export vérifié (dimensions de la zone rognée).

## L4 · Taille et format [x] (2026-12-01)
**Objectif** : la fenêtre « Redimensionner » devient « Taille et format » : PNG, JPEG ou WebP, poids maximal (200 Ko, 500 Ko, 1 Mo, 2 Mo), poids obtenu affiché.
**Critères d'acceptation**
- [x] Avec « 500 Ko max », le fichier obtenu fait 500 Ko ou moins (qualité, puis taille réduites si besoin).
- [x] Le poids et les dimensions du résultat sont affichés avant d'enregistrer.
**Tests prévus** : Vitest sur la recherche de qualité (fonction pure avec encodeur simulé).

## L5 · Historique et app installable [x] (2026-12-01)
**Objectif** : épingler, chercher ; installer l'app ; l'ouvrir hors ligne.
**Critères d'acceptation**
- [x] Épingler (bouton et touche P) : l'élément passe dans « Épinglés », n'est jamais effacé par la limite de 60.
- [x] Recherche (touche /) dans les titres, textes et noms de fichiers ; état « aucun résultat ».
- [x] Manifeste, icônes 192 / 512, travailleur de service : l'app se recharge hors ligne après une visite ; bouton « Installer » quand le navigateur le propose.
**Tests prévus** : Playwright hors ligne (contexte offline) après une première visite.

## L6 · Markdown pour l'IA [x] (2026-12-01)
**Objectif** : un PDF, un Word, un classeur ou un contenu collé se copie ou s'enregistre en Markdown léger (comme MarkItDown), pour qu'une IA le lise avec peu de jetons.
**Critères d'acceptation**
- [x] PDF : texte extrait sur l'appareil, titres reconnus par la taille de police, paragraphes et listes reconstitués.
- [x] Word (.docx) : titres, gras, listes et tableaux conservés en Markdown.
- [x] Classeur : toutes les feuilles, une section par feuille ; contenu Word ou web collé : tableau et mise en forme en Markdown.
- [x] « Copier en Markdown » et « Enregistrer en .md » ; la notification donne la longueur et une estimation des jetons.
- [x] Aucune requête hors du site (moteur PDF servi par le site).
**Tests prévus** : Vitest sur la reconstruction PDF → Markdown (lignes, titres, listes) ; bout en bout sur un vrai PDF et un .docx générés.

## L7 · Finitions et relecture [x] (2026-12-01)
- [x] Captures aux 4 tailles, clair et sombre ; console propre ; agent `relecteur` ; README et FONCTIONNALITES à jour.
