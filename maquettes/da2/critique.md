# Critique de design : Salary Pulse, version « Choc des haki »

## Impression générale
La version est propre, lisible et cohérente, mais elle reprend le gabarit d'une landing page SaaS en mode sombre. Imu et Xebec servent de papier peint fondu dans le noir au lieu de structurer la page. On ne reconnaît One Piece qu'en regardant les images : la mise en page, elle, pourrait servir à n'importe quel site.

## Pourquoi ça ressemble à « la plupart des sites »
| Constat | Gravité | Piste |
|---|---|---|
| Fond quasi noir, une seule police sans empattement, cartes à coins arrondis de 6 px, onglets en pilule : c'est le kit standard des interfaces sombres actuelles | 🔴 | Trouver un langage graphique propre : cases de manga, avis de recherche, idéogrammes peints |
| Les personnages sont fondus dans le noir par des dégradés et restent derrière le contenu | 🔴 | Les cadrer net (bord de case, découpe, cadre d'affiche) et faire passer le contenu devant eux, dans leur espace |
| Tout est rectangulaire et centré dans une colonne de 1 280 px | 🟡 | Casser la grille : cases de tailles inégales, découpes en biais, éléments qui débordent du cadre |
| Le texte n'a qu'une seule voix (Archivo) | 🟡 | Une police d'affichage forte (Dela Gothic One, Bodoni, pinceau) contre une police de lecture neutre |
| Le haki n'apparaît qu'en transition ; ailleurs, la page est calme | 🟡 | Rendre l'énergie permanente mais immobile : traits de vitesse, onomatopées, tension des diagonales |
| Les couleurs sont des teintes « néon sur noir » génériques | 🟢 | Une palette d'impression : encre, papier et rouge, ou papier d'affiche, noir et rouge sang |

## Ce qui fonctionne et doit rester
- La transition en encre et éclairs : à garder telle quelle.
- La hiérarchie des chiffres : le montant du mois est vu en premier.
- La lisibilité et les contrastes : le texte courant reste au-dessus de 4,5:1.
- Les zones cliquables : 44 px minimum.

## Priorités
1. **Un langage graphique issu du manga ou de l'univers One Piece**, et non du web : c'est ce qui crée l'identité.
2. **Les personnages composent la page** au lieu de la décorer.
3. **Deux voix typographiques** très contrastées.
