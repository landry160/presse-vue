# Vision : Presse-Vue

> À relire avant tout changement. Quand une décision contraire à la vision est prise, on met ce fichier à jour.

## Demandes d'origine (1er décembre 2026)
1. « je veux que tu ameliores mon application presse-vue et tout, il n'est pas asssez haute gamme, professionnel, moderne , simple d'utilisation »
2. (après la refonte, devant un classeur Excel affiché en tableau) « est ce que ca a toutes les fonctonnalités au quel tu poenses et vraiment a quoi ca sert vraiment cetet apllication comment ca va metre utilise »
3. « fait le 1 à 4 et corrife les defautd », soit : (1) extraire le texte d'une image, (2) rogner, annoter, flouter, (3) convertir et alléger, (4) app installable, recherche et épingles ; plus les deux défauts Excel (« 0,15 » au lieu de « 15 % », colonnes vides).

## Intention
Passer de la visionneuse à **coller → transformer → recopier**, en un ou deux clics, sans rien installer et sans rien envoyer sur Internet. L'impression laissée : un outil sobre et rapide, du niveau des bons utilitaires payants.

## Pour qui
- **Landry** (et toute personne qui copie-colle beaucoup) : sur l'ordi pour les cours, le travail et les tâches Asana, parfois sur le téléphone. Plusieurs fois par jour une fois l'app installée. Veut d'abord récupérer du texte d'une capture et préparer une capture propre à partager.

## Fonctions, par ordre d'importance
1. **Coller et voir** n'importe quoi en grand (image, texte, Word, Excel, fichier). *Existe.*
2. **Extraire le texte d'une image**, en français et en anglais, sur l'appareil.
3. **Modifier une capture** : rogner, flèche, rectangle, surligner, masquer (pixeliser), texte ; puis recopier.
4. **Convertir** : tableau → CSV ou Markdown ; texte nettoyé (lignes jointes, espaces, casse) ; image dans un format et sous un poids cible.
5. **Historique** : épingles (jamais effacées) et recherche.
6. **Installable** (PWA) et utilisable hors ligne après la première visite.
7. **Markdown pour l'IA** : PDF, Word, classeur ou contenu collé → Markdown léger, copié ou enregistré en .md.

## Ce qui ne doit pas changer
- Le style cuivre sobre de la refonte du 1er décembre (jetons, une seule couleur vive, Auto / Clair / Sombre).
- Rien n'est envoyé sur Internet : le traitement (lecture du texte compris) se fait dans le navigateur, et les fichiers de lecture du texte sont servis par le site lui-même, pas par un CDN.
- Chaque transformation crée un nouvel élément dans l'historique, le sélectionne et le recopie : l'original n'est jamais modifié.
- Les raccourcis existants (Ctrl + V, + − 0 1 F R, ↑ ↓, Échap).

## Hors de portée (pour l'instant)
- Comptes, synchronisation entre appareils, partage par lien.
- Recevoir un partage depuis une autre app du téléphone (share target).
- Déplacer ou modifier une annotation déjà posée (on annule à la place).
- Lire le texte d'une vidéo.
- Recherche dans l'historique sur téléphone (vient plus tard si besoin).

## Décisions
| Date | Sujet | Décision | Pourquoi |
|---|---|---|---|
| 2026-12-01 | Couleurs | Fin des 5 thèmes, cuivre seul | Projet perso en style cuivre, plus simple |
| 2026-12-01 | Excel | SheetJS 0.20.3 (source officielle) au lieu de read-excel-file | Donne le format de chaque cellule (%, $, dates), lit aussi .xls, .ods, .csv |
| 2026-12-01 | Formats Excel | Affichés comme Excel en français : « 15 % », « 1 800,00 $ » | Le format anglais (« 1,800 ») trompe |
| 2026-12-01 | Colonnes vides | Masquées, les lettres des autres colonnes restent vraies | Elles prenaient la place sans rien montrer |
| 2026-12-01 | Lecture du texte | tesseract.js 7, français + anglais, fichiers copiés dans le site au build | Hors ligne et rien vers un CDN |
| 2026-12-01 | Annotations | Éditeur maison sur canvas, pas de bibliothèque | Six outils suffisent, poids minimal |
| 2026-12-01 | Masquer | Pixelisation à gros blocs, pas un flou | Un flou léger se devine encore |
| 2026-12-01 | Image allégée | « Recopier » donne du PNG (seul format accepté par le presse-papiers) ; JPEG / WebP s'enregistrent ou s'ajoutent à l'historique | Limite des navigateurs |
| 2026-12-01 | Tests | Vitest 5.1.0 sur la logique pure (`src/lib`) | Les conversions doivent rester exactes |

## Retours
- 2026-12-01 : « copier ou enregistrer le fichier en markitdown […] pour que ca soit plus facile a claude ou autre d'IA de lire sans avoir a consommer trop de tokens » → lot L6, le PDF sort du « hors de portée ».
- 2026-12-01 : « pas asssez haute gamme, professionnel, moderne, simple d'utilisation » → refonte cuivre, moins d'options visibles.
- 2026-12-01 : classeur Excel affiché en caractères illisibles → détection du texte stricte, aperçu en tableau.
- 2026-12-01 : « a quoi ca sert vraiment » → l'app doit transformer, pas seulement montrer.
