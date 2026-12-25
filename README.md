# Salary Pulse

Suivi de salaire en temps réel + hub multi-modules, en **HTML / CSS / JavaScript vanilla** (aucun framework, aucun build).
Direction artistique : One Piece, Imu (bleu) contre Rocks D. Xebec (rouge). Une DA par page, reliée par la même barre de navigation, le même rouge, la numérotation en kanji 壱 弐 参 肆 et des plaques taillées en biais :
- **Menu « 覇王色 »** : l'écran est fendu en diagonale (Imu à gauche, Xebec à droite) ; la faille d'éclairs se déplace avec la part du mois déjà gagnée.
- **Dashboard « PRIME »** : le salaire du mois est la prime de Xebec, sur un avis de recherche ; le cumul est celui d'Imu, « EFFACÉ ».
- **Calendrier « ドン!! »** : une planche de manga (papier, cases à bord épais, bulle d'Imu, onomatopée).
- **Mes sites et Grille RNCP** : mélange des deux, cases de manga posées sur le fond sombre du 覇王色.

Le haki des rois (éclairs noirs à halo rouge) sert de transition entre les pages et se déclenche à chaque minute gagnée. **Aucun son** (retirés à la demande).
Polices : Archivo (interface), Dela Gothic One (manga), Bodoni Moda (avis de recherche), Yuji Boku (kanji seulement, sous-ensemble).
Les tokens (couleurs, police, dimensions, mouvement) sont en tête de `shared/shared.css`.

## Structure

```
dashboard-salaire/
├── index.html              redirection vers main-menu/
├── .nojekyll               GitHub Pages sans Jekyll
├── shared/
│   ├── shared.css          design system « 覇王色 » (tokens, barre de navigation, plaques en biais, jauges)
│   ├── shared.js           window.SP : config, storage, audio, statut, en-tête, navigation et transition haki
│   ├── haki.js             window.Haki : éclairs du haki des rois (Canvas 2D), transition entre pages
│   ├── art/                illustrations d'Imu et de Xebec (webp), recadrées et étalonnées depuis les images fournies
│   ├── scheduleConfig.js   ← planning, salaire, horaires, jours d'école (À MODIFIER ICI)
│   └── schedule-engine.js  window.Schedule : types de jour, taux journalier, progression
├── main-menu/              écran fendu : script.js (sélection, jauges, position de la faille) · art/ (imu.webp, xebec.webp)
├── dashboard-salary/       script.js (moteur) · salary-ui.js (affichage) · style.css
├── calendar/               calendar-engine.js (pur) · calendar-ui.js · calendar.css
├── sites/                  sites-config.js (liste des sites) · sites-ui.js · sites.css
└── rncp/                   rncp-data.js (référentiel, fixe) · rncp-prompt.js (prompts Claude Chat) · rncp-ui.js · rncp.css
```

Chaque page module déclare `<body data-sp-page="…">` et un `<header data-sp-header="module">` : le shell
(portraits, titre, onglets des modules, horloge, transition, touche Échap) est monté par `shared.js`. Les pages chargent
`scheduleConfig.js` puis `schedule-engine.js` avant `shared.js`.

## Déploiement (GitHub Pages)

Pages sert les fichiers avec `Cache-Control: max-age=600`. Tous les scripts et feuilles de style portent donc un `?v=VERSION`
(dans chaque `index.html`, version actuelle `20261225a`) : **changer cette version à chaque mise en ligne** pour qu'aucun navigateur ne mélange d'anciens et de nouveaux fichiers.
En cas d'affichage incomplet (« -- », « undefined »), recharger avec Ctrl+F5.

## Lancer

```bash
python -m http.server 8000
```
puis http://localhost:8000.

## Navigation

| Touche | Action |
| --- | --- |
| ↑ ← / ↓ → (ou Z·W / S) | module précédent / suivant (cyclique) |
| Entrée / Espace | ouvrir le module sélectionné |
| Échap | retour au menu depuis un module |

Souris, tactile et clavier partagent le même état : `selectedModuleIndex` (0 Dashboard · 1 Calendrier · 2 Mes sites · 3 Grille RNCP).

## Planning et calcul du salaire

Tout se règle dans **`shared/scheduleConfig.js`** ; les calculs sont dans `shared/schedule-engine.js`.

- **Salaire** : `MONTHLY_NET` (1 130 €) réparti sur les **jours payés** du mois → `taux journalier = 1 130 / nombre de jours payés`.
- **Jours payés** : `PAID_DAY_TYPES` (par défaut entreprise, école et fériés ; **jamais le week-end**). Retirer `'school'` pour geler le salaire les jours d'école.
- **Horaires** : `WORK_HOURS` (08:30 → 16:30). Le compteur monte à la **minute entière** pendant ces heures.
- **Montants réels** : `ACTUAL_MONTHLY_NET` (ex. septembre 2026 = 712,44 €) remplace le calcul pour un mois déjà payé ; le taux journalier de ce mois devient montant réel ÷ jours payés.
- **Week-end / jour non payé** : cumul figé, bandeau « ACQUISITION EN PAUSE ».
- **Premier mois** (`PRORATE_FIRST_MONTH`) : taux calculé sur le mois complet, seuls les jours à partir du 14/09/2026 comptent (septembre 2026 ≈ 691 €).
- **Jours d'école** : 71 jours (24/09/2026 → 15/09/2027), extraits du planning ASRS 2026-2027 et listés par mois.
- Tous les autres jours de semaine sont des **jours d'entreprise** (SAS NOOUS).

## Calendrier

Vues **Mois** et **Année** (bascule en haut), jours colorés par type (entreprise = rouge, école = bleu, week-end = hachuré, férié = noir), trois barres de progression (entreprise, école, alternance totale), navigation ‹ › / PageUp-PageDown / flèches, jour actuel monumental, bulle d'Imu avec le type du jour, intro « changement de jour » (ignorée avec `prefers-reduced-motion`).

Le module GTA 6 a été retiré (jeu sorti).

## Mes sites

Le module « MES SITES » liste les autres sites (portfolio, suivi d'alternance…). **Pour en ajouter un, copier un bloc dans `sites/sites-config.js`** (titre, url, description, tags) : aucun autre fichier à modifier. Les liens s'ouvrent dans un nouvel onglet.

## Grille RNCP (mémoire)

Le module « GRILLE RNCP » suit les **63 compétences** du titre (RNCP 41996, source : *Fiche missions ASRS*, 4 blocs, 27 types de missions) :
ce qui reste à faire, ce qui est en cours, ce qui est validé. Un clic sur une compétence ouvre sa fiche : texte du référentiel, mission type, et **ce qui a été fait** (preuves datées, avec la conversation d'origine).

- **Statuts** : `À FAIRE` (aucune preuve) · `EN COURS` (au moins une preuve) · `VALIDÉE` (posée à la main, bouton « Marquer comme validée » de la fiche ; un JSON de Claude Chat ne peut pas la poser).
- **Suivi privé** : le site est public, donc **aucune preuve n'est dans le dépôt**. Elles sont enregistrées dans le navigateur (localStorage) et dans un fichier de sauvegarde `rncp-sauvegarde-AAAA-MM-JJ.json`, à garder dans un dossier privé. Un visiteur voit une grille vide. Ne jamais ajouter ce fichier au dépôt (`.gitignore` le bloque).
- **Mise à jour hebdo** (bas de la page) : copier le prompt « Chaque semaine », le coller dans le projet Claude Chat, coller le JSON renvoyé puis **IMPORTER**, enfin **TÉLÉCHARGER LA SAUVEGARDE**. Les doublons (date + titre) sont ignorés. Un JSON sans compétence met seulement la date à jour.
- **Prompt expert** : à ajouter une fois au projet Claude Chat (règles, 65 compétences officielles, livrables et critères du jury).
- **Autre ordinateur ou navigateur** : **RESTAURER UNE SAUVEGARDE**. La restauration fusionne avec ce qui est déjà présent.
- **Fichiers** : `rncp/rncp-data.js` = référentiel ; `rncp/rncp-prompt.js` = textes publics des prompts, sans donnée privée ni détail de l'entreprise (le `contexte` privé est dans la sauvegarde).
- **Limites** : toute personne utilisant cette session de navigateur voit les preuves, et effacer les données du navigateur les supprime. Tout est affiché en `textContent`, les identifiants inconnus sont ignorés, rien n'est envoyé sur Internet.
- **Retard** : la page signale en rouge une dernière mise à jour de plus de 7 jours. **Impression** : `Ctrl+P` produit une grille noir et blanc exploitable comme annexe du mémoire.
- Lien direct vers une compétence : `rncp/#BC01-02`.

## Persistance

Clé `salary_pulse_state_v2` pour le salaire (la grille RNCP a la sienne : `salary_pulse_rncp_local_v1`) (minutes du jour, minutes simulées, jour, démo). Lecture validée et bornée,
remise à zéro au changement de jour, écriture protégée (quota / navigation privée).

## Accessibilité & performance

Focus visible, lien d'évitement, `aria-current` / `aria-pressed`, `prefers-reduced-motion`, aucun son,
animations sur `transform` / `opacity`, une seule horloge 1 Hz.

## Illustrations et crédits

Les images d'Imu et de Rocks D. Xebec (`shared/art/`, `main-menu/art/`) sont des illustrations fournies par le propriétaire du site, seulement recadrées, détourées ou étalonnées.
One Piece appartient à ses ayants droit (Eiichiro Oda / Shueisha). **Auteurs des illustrations : à compléter, et autorisation à vérifier, avant toute mise en ligne publique.**

| Fichier | Utilisation |
| --- | --- |
| `shared/art/imu-cornes.webp`, `main-menu/art/xebec.webp` | menu |
| `shared/art/xebec-rire.webp`, `main-menu/art/imu.webp`, `imu-yeux.webp` | dashboard, avis de recherche |
| `shared/art/imu-halo.webp` | calendrier, case d'Imu |
| `shared/art/xebec-sourire.webp`, `imu-visage.webp` | mes sites, cases |
| `shared/art/imu-yeux.webp` | grille RNCP, en-tête |
| `shared/icons/favicon-32.png`, `apple-touch-icon.png` | icône du site (œil d'Imu, recadré depuis `imu-oeil.webp`) |
| `shared/art/xebec-assis.webp`, `xebec-rouge.webp` | inutilisées (gardées pour les maquettes) |
