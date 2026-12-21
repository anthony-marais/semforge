# Système — Semforge

Décisions prises pour fermer la marque à partir du brief. Les fichiers SVG sont dans `marque/`, les icônes dans `favicon/`, les planches dans `planches/`.

## Décisions

1. **Grille 24.** Les barres passent de x = 1,5 / 7,2 / 12,9 / 18,6 (largeur 3,1) à x = 3 / 8 / 13 / 18 (largeur 3, intervalle 2, rayon 1,5). Les hauteurs restent 8, 13, 10, 18 au repos, et 13, 7, 16, 15 au survol. Baseline y = 21.
2. **Une rampe, deux jeux de stops.** Le milieu du logo (55 %) et celui du texte sombre (48 %) sont ramenés à 50 %. Même teintes, mêmes rôles.
3. **La barre signature garde la rampe claire**, y compris sur `#101013`. Le bleu profond reste lisible sur une barre large. La rampe relevée est réservée au texte sur fond sombre, où le filet de lettre est trop fin pour porter `#3D2BFF`.
4. **Une seule famille de surfaces sombres.** Fond `#101013`, relevé `#1A1A1E`. Les cartes bleu nuit `#121426` et `#202237` sortent.
5. **Le bouton plein est ivoire ou encre.** `#F1F1FA` et le texte `#0D1023` sont absorbés par l’ivoire `#FAFAF4` et le fond `#101013`. `#F9FAFE` est absorbé par l’ivoire.
6. **Le wordmark est Geist Medium vectorisé**, graisse 500, interlettrage −0,04 em. Ce n’est pas un lettrage dessiné lettre par lettre. La version courte est le symbole seul.

## Grille

- ViewBox `0 0 24 24`.
- Zone de protection : 3 unités autour du viewBox, soit une largeur de barre. Rien dans cette marge.
- Symbole minimum : 16 px, sur le dessin pixel (pas le vecteur). Les trois premières barres sont en ivoire à 42 %, la barre signature porte l’éclat.
- Lockup minimum : symbole 24 px. En dessous, le symbole seul.
- Le vecteur tombe sur des pixels entiers à 24 px (barre de 3 px, intervalle de 2 px) et à ses multiples. À 16 et 32 px, l’intervalle ne tombe pas juste : utiliser le dessin pixel.

Dessin pixel, tuile 16, fond `#101013`. Barres 1 à 3 : ivoire à 42 %. Barre 4 : éclat, bleu en bas, rouge en haut.

| Barre | x   | largeur | hauteur |
| ----- | --- | ------- | ------- |
| 1     | 1   | 2       | 6       |
| 2     | 5   | 2       | 10      |
| 3     | 9   | 2       | 8       |
| 4     | 13  | 2       | 14      |

La tuile 32 est ce dessin ×2. Baseline au bord bas, marge 1 px.

## Dégradé

Angle du texte : 100° (presque vers la droite, légèrement vers le bas).

Orientation de la barre : verticale, du bas vers le haut.

**Éclat clair** — barre signature, et mot mis en avant sur fond clair.

| Stop  | Hex       | RVB          |
| ----- | --------- | ------------ |
| 0 %   | `#3D2BFF` | 61, 43, 255  |
| 50 %  | `#C026D3` | 192, 38, 211 |
| 100 % | `#FF2438` | 255, 36, 56  |

**Éclat sombre** — mot mis en avant sur `#101013` seulement.

| Stop  | Hex       | RVB          |
| ----- | --------- | ------------ |
| 0 %   | `#6D5BFF` | 109, 91, 255 |
| 50 %  | `#E045E8` | 224, 69, 232 |
| 100 % | `#FF4D5E` | 255, 77, 94  |

L’éclat signe un mot, la dernière barre, ou le point de 6,4 px devant un surtitre. Il ne remplit pas un bouton, un fond, ni un titre entier.

## Palette

Cinq couleurs suffisent sur une slide : fond, relevé, encre ou ivoire, signal, éclat. Le reste est réservé à l’interface.

### Sombre (défaut)

| Rôle                 | Hex                       | RVB             |
| -------------------- | ------------------------- | --------------- |
| Fond                 | `#101013`                 | 16, 16, 19      |
| Relevé               | `#1A1A1E`                 | 26, 26, 30      |
| Ivoire               | `#FAFAF4`                 | 250, 250, 244   |
| Atténué              | `#A8A597`                 | 168, 165, 151   |
| Discret              | `#949082`                 | 148, 144, 130   | 5,4:1 sur le relevé (AA pour les libellés de 11 à 13 px) |
| Filet                | `#27272B`                 | 39, 39, 43      |
| Filet fort           | `#3A3A40`                 | 58, 58, 64      |
| Signal               | `#B9A6FF`                 | 185, 166, 255   |
| Bouton plein         | `#FAFAF4`                 | texte `#101013` |
| Bouton plein, survol | `#D6D6E5`                 | 214, 214, 229   |
| Bouton fantôme       | ivoire à 5 %, survol 10 % | texte ivoire    |

### Clair

| Rôle                 | Hex                      | RVB             |
| -------------------- | ------------------------ | --------------- |
| Fond                 | `#F5F6FC`                | 245, 246, 252   |
| Relevé               | `#FDFDFF`                | 253, 253, 255   |
| Discret de fond      | `#EFEFF9`                | 239, 239, 249   |
| Encre                | `#111428`                | 17, 20, 40      |
| Atténué              | `#484C5E`                | 72, 76, 94      |
| Discret              | `#666878`                | 102, 104, 120   |
| Filet                | `#DCDDE9`                | 220, 221, 233   |
| Filet fort           | `#C2C2D4`                | 194, 194, 212   |
| Signal               | `#3D2BFF`                | 61, 43, 255     |
| Bouton plein         | `#111428`                | texte `#FAFAF4` |
| Bouton plein, survol | `#252B4C`                | 37, 43, 76      |
| Bouton fantôme       | encre à 5 %, survol 10 % | texte encre     |

Surfaces plates, filet 1 px, rayon 8 px. Bouton : 14 px, graisse 500, hauteur 48 px, rayon 6 px. Pas d’ombre portée.

## Wordmark

« Semforge », Geist Sans Medium, vectorisé dans `wordmark-encre.svg` et `wordmark-ivoire.svg`. Dans le lockup, le mot est à 15 px pour un symbole de 32 px, avec 8 px entre les deux, centré sur le symbole.

## Fichiers

| Fichier                             | Usage                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `marque/symbole-couleur.svg`        | Barres 1 à 3 en encre à 42 %, barre 4 en éclat. Fond clair.                                                   |
| `marque/symbole-couleur-sombre.svg` | Même chose, barres 1 à 3 en ivoire. Fond `#101013`.                                                           |
| `marque/symbole-encre.svg`          | Une encre. Barre 4 pleine.                                                                                    |
| `marque/symbole-ivoire.svg`         | Un ivoire, à poser sur `#101013`.                                                                             |
| `marque/symbole-mono.svg`           | Quatre barres pleines, `currentColor`. Petit format.                                                          |
| `marque/wordmark-*.svg`             | Mot seul.                                                                                                     |
| `marque/lockup-*.svg`               | Symbole + mot.                                                                                                |
| `marque/grille.svg`                 | Construction, protection, minimums, versions.                                                                 |
| `marque/grille.png`                 | La même planche, en image.                                                                                    |
| `favicon/favicon.svg`               | Tuile pixel couleur, fond `#101013`.                                                                          |
| `favicon/favicon-16.png`            | Même dessin, 16 px.                                                                                           |
| `favicon/favicon-32.png`            | Même dessin ×2.                                                                                               |
| `favicon/apple-touch-icon.png`      | 180 px, symbole couleur sur `#101013`.                                                                        |
| `favicon/icon-512.png`              | 512 px, symbole couleur sur `#101013`.                                                                        |
| `planches/usage.png`                | Hero, bouton, surtitre, barre latérale, les deux fonds.                                                       |
| `planches/interdit.png`             | Ce qu’il ne faut pas faire.                                                                                   |
| `linkedin/banniere.png`             | Couverture de profil LinkedIn, 1584 × 396. Fond `#101013`. L’éclat signe « semantics » et la barre signature. |

Les SVG ivoire et couleur sombre sont transparents. Ils se posent sur `#101013`.
