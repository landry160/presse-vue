# Contrat de conversion — Presse-Vue (HTML unique → Next.js)

Chaque point doit exister dans la version Next.js.

## Coller / importer
- [ ] Ctrl+V / ⌘+V n'importe où (événement `paste` global)
- [ ] Bouton « Coller » (en-tête + gros bouton de l'état vide) via `navigator.clipboard.read()`, avec toast de repli si bloqué
- [ ] Zone de collage tactile (`contenteditable`) sur écrans tactiles : état vide + bande d'historique mobile
- [ ] Glisser-déposer de fichiers avec voile « Déposez pour afficher »
- [ ] Règles d'import : texte → Texte ; HTML + texte → Contenu riche ; Word/Excel : image jointe au contenu riche ; images → Image ; autres fichiers → Fichier ; doublon texte/image → resélection + toast
- [ ] Miniatures légères (160 px) générées à l'import

## Visionneuse d'image
- [ ] Ajustement à l'écran après décodage (fondu d'apparition)
- [ ] Zoom molette animé ancré sous le curseur ; pincement pavé tactile (wheel + ctrl) instantané
- [ ] Boutons − / + / Ajuster / 1:1, libellé du zoom en %
- [ ] Déplacement en glissant ; pincement à deux doigts ; double-clic ajuster ↔ zoom ×2
- [ ] 4 poignées de coin (coin opposé fixe, proportions gardées) + étiquette de taille affichée
- [ ] Plein écran (voile sombre + bouton fermer), Échap pour quitter
- [ ] Rendu pixelisé au-delà de 300 %
- [ ] Ré-ajustement au redimensionnement de la fenêtre (si en mode ajusté)
- [ ] Raccourcis : + − 0 1 F R

## Taille et format (vraie taille en pixels)
- [ ] Curseur 1–400 %, préréglages 25/50/75/150/200 %, « Taille affichée »
- [ ] Largeur/hauteur avec verrou de proportions
- [ ] Format PNG / JPEG / WebP, poids maximal (200 Ko à 2 Mo), poids et dimensions du résultat affichés
- [ ] Recopier (PNG seulement), Enregistrer, Ajouter à l'historique

## Contenu riche (HTML)
- [ ] Onglets Aperçu / Image (si jointe) / Texte / Code
- [ ] Aperçu dans une iframe `sandbox` (`srcDoc`), liens dans un nouvel onglet
- [ ] Avis si images locales de Word (`src="file:`)

## Texte
- [ ] Compteurs caractères / mots / lignes
- [ ] Texte plus petit / plus grand (10–48 px)
- [ ] Bouton JSON (formatage) si JSON valide
- [ ] Bouton « Ouvrir le lien » si le texte est une URL
- [ ] Aperçu couleur si le texte est une couleur CSS

## Fichiers
- [ ] Vidéo, audio, PDF, classeurs Excel .xlsx en tableau avec onglets (≤ 20 Mo), fichiers texte (≤ 5 Mo, jamais un fichier binaire) ; carte générique sinon, avec un nom de type lisible

## Actions
- [ ] Recopier (image PNG, HTML riche + texte, texte ; message pour les fichiers)
- [ ] Enregistrer (nom horodaté)
- [ ] Supprimer avec confirmation (nom de l'élément)

## Historique
- [ ] IndexedDB, 60 éléments max, repli en mémoire
- [ ] États chargement (squelettes), vide, erreur + « Réessayer »
- [ ] Liste desktop + bande mobile, élément actif marqué
- [ ] Temps relatif rafraîchi chaque minute
- [ ] Vider l'historique avec confirmation
- [ ] ↑ / ↓ pour naviguer

## Apparence & divers
- [ ] Thème Auto / Clair / Sombre dans l'en-tête (un seul bouton sur téléphone), persistance `ui_theme`, suivi du système en direct
- [ ] Script anti-flash du thème
- [ ] Toasts (succès / erreur / info), en bas à droite (sous l'en-tête sur téléphone), 2,8 s pour un succès, 5 s sinon
- [ ] État vide : touches Ctrl/⌘ + V dessinées, « Coller » et « Choisir un fichier », types pris en charge, mention de confidentialité ; colonne Historique masquée tant qu'elle est vide
- [ ] Bouton Coller de l'en-tête masqué sur l'état vide
- [ ] Fond uni (plus d'animation de fond) ; `prefers-reduced-motion` respecté
- [ ] Échap ferme la modale ouverte

## Transformer (lots L1 à L6, décembre 2026)
- [ ] Menu Convertir : tableau / feuille → CSV ou Markdown ; texte → lignes jointes, espaces nettoyés, casse
- [ ] Classeurs .xlsx / .xls / .ods / .csv : formats fr-CA, colonnes vides et cachées retirées, CSV en UTF-8 gardé tel quel (virgule décimale respectée)
- [ ] Extraire le texte d'une image (touche E), progression annulable, rien vers un CDN
- [ ] Éditeur (touche M) : rogner, flèche, rectangle, surligner, masquer, texte ; Ctrl + Z / Ctrl + Y ; « Terminer » recopie et ajoute
- [ ] Markdown pour l'IA : PDF, Word, classeur entier, contenu collé ; copier ou enregistrer en .md ; jetons estimés
- [ ] Chaque transformation crée un élément sélectionné et recopié

## Retrouver
- [ ] Épingles (touche P) : rubrique « Épinglés », jamais effacées par la limite ni par « Vider »
- [ ] Recherche (touche /) sans accents, état « aucun résultat »
- [ ] Manifeste, icônes, travailleur de service : rechargement hors ligne ; bouton Installer
