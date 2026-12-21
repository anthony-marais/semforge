# Brief graphique — Semforge

**Produit.** Semforge, site prévu semforge.ai. SaaS pour la petite entreprise, la startup et le grand groupe, quand les données sont dispersées et qu’il n’y a pas à monter une plateforme data. Promesse : connecter les outils, obtenir des données unifiées, des indicateurs, des dashboards et une IA qui cite la métrique au lieu de l’inventer.

**Phrase produit (FR).** La data de votre entreprise, sans avoir besoin de construire une équipe Data.

**Phrase produit (EN, à l’écran).** Data products with semantics you own.

**Ton visuel voulu.** Encre corporate, éclat technique. Sombre, net, proche des surfaces type Mistral. L’éclat (bleu → violet → rouge) signe ce qui est vivant, signé, possédé : un mot clé, la dernière barre du logo, un point de section. Les boutons restent encre. L’éclat n’est pas une deuxième couleur de bouton.

**Public du graphiste.** Le logo et les couleurs actuels ont été posés dans le code pour avancer. Ils ne sont pas une identité finie. Il faut un système que l’on puisse appliquer au site, à l’application, à un favicon, à une signature mail et à un deck, sans réinventer à chaque écran.

## 1. Logo actuel (à reprendre)

Marque construite en SVG, viewBox `0 0 24 24`, affichée à 32 px à côté du mot.

Quatre barres verticales à bouts ronds (égaliseur / signal), qui poussent vers le haut depuis une ligne de base à y = 21.

| Barre | x    | largeur | rayon | hauteur au repos | hauteur au survol |
| ----- | ---- | ------- | ----- | ---------------- | ----------------- |
| 1     | 1,5  | 3,1     | 1,55  | 8                | 13                |
| 2     | 7,2  | 3,1     | 1,55  | 13               | 7                 |
| 3     | 12,9 | 3,1     | 1,55  | 10               | 16                |
| 4     | 18,6 | 3,1     | 1,55  | 18               | 15                |

- Barres 1 à 3 : couleur du texte, opacité 42 %.
- Barre 4 : dégradé vertical, du bas vers le haut — `#3D2BFF` à 0 %, `#C026D3` à 55 %, `#FF2438` à 100 %.
- Au survol, les hauteurs s’inversent (animation ressort). Si le mouvement est réduit, la marque reste au repos.

**Wordmark.** « Semforge », police Geist Sans, graisse 500, 15 px, interlettrage −0,04 em, 8 px à droite de la marque. Couleur du texte (ivoire en sombre, encre en clair).

**Ce qui ne tient pas.** Pas de fichier maître. Pas de favicon dédié. Pas de version une couleur, pas de zone de protection, pas de taille minimale. Les positions (1,5 / 7,2 / 12,9 / 18,6) ne tombent pas sur une grille propre. Le dégradé du logo et celui des textes ne sont pas les mêmes.

## 2. Couleurs de marque (les seules à garder comme signature)

**Éclat clair** (logo + textes mis en avant en mode clair), linéaire à 100° :

| Stop  | Hex       | RVB          |
| ----- | --------- | ------------ |
| 0 %   | `#3D2BFF` | 61, 43, 255  |
| 50 %  | `#C026D3` | 192, 38, 211 |
| 100 % | `#FF2438` | 255, 36, 56  |

**Éclat sombre** (textes mis en avant sur fond noir), même angle :

| Stop  | Hex       | RVB          |
| ----- | --------- | ------------ |
| 0 %   | `#6D5BFF` | 109, 91, 255 |
| 48 %  | `#E045E8` | 224, 69, 232 |
| 100 % | `#FF4D5E` | 255, 77, 94  |

**Signal** (filet actif, focus, icône sélectionnée) :

| Usage  | Hex       | RVB           |
| ------ | --------- | ------------- |
| Clair  | `#3D2BFF` | 61, 43, 255   |
| Sombre | `#B9A6FF` | 185, 166, 255 |

L’éclat marque un mot ou la dernière barre. Il ne remplit pas un bouton, un fond de page, ni un grand aplat.

## 3. Surfaces — mode sombre (défaut)

Le site et l’application s’ouvrent en sombre.

| Rôle                     | Hex                      | RVB           | Note                                     |
| ------------------------ | ------------------------ | ------------- | ---------------------------------------- |
| Fond                     | `#101013`                | 16, 16, 19    | Quasi noir, légèrement chaud             |
| Fond relevé / secondaire | `#1A1A1E`                | 26, 26, 30    | Cartes et zones secondaires du marketing |
| Texte                    | `#FAFAF4`                | 250, 250, 244 | Ivoire, pas blanc pur                    |
| Texte atténué            | `#A8A597`                | 168, 165, 151 |                                          |
| Texte discret            | `#7E7A6D`                | 126, 122, 109 |                                          |
| Filet                    | `#27272B`                | 39, 39, 43    |                                          |
| Filet fort               | `#3A3A40`                | 58, 58, 64    |                                          |
| Bouton plein             | `#F1F1FA`                | 241, 241, 250 | Texte du bouton : `#0D1023`              |
| Bouton plein, survol     | `#D6D6E5`                | 214, 214, 229 |                                          |
| Bouton fantôme           | encre à 5 %, survol 10 % |               | Texte ivoire                             |

**Incohérence à trancher.** Les cartes de l’application en sombre sont un bleu nuit (`#121426`, survol `#202237`), alors que le fond marketing est un noir neutre (`#101013` / `#1A1A1E`). Il faut une seule famille de surfaces.

## 4. Surfaces — mode clair

| Rôle                 | Hex       | RVB             |
| -------------------- | --------- | --------------- |
| Fond                 | `#F5F6FC` | 245, 246, 252   |
| Fond relevé          | `#FDFDFF` | 253, 253, 255   |
| Fond discret         | `#EFEFF9` | 239, 239, 249   |
| Texte / encre        | `#111428` | 17, 20, 40      |
| Texte atténué        | `#484C5E` | 72, 76, 94      |
| Texte discret        | `#666878` | 102, 104, 120   |
| Filet                | `#DCDDE9` | 220, 221, 233   |
| Filet fort           | `#C2C2D4` | 194, 194, 212   |
| Bouton plein         | `#111428` | texte `#F9FAFE` |
| Bouton plein, survol | `#252B4C` |                 |

L’encre est un bleu nuit, pas un noir neutre. Le fond clair est légèrement lavande.

## 5. Typographie actuelle

Une seule famille : **Geist Sans** (Vercel), pour l’interface et les titres.

| Usage                          | Réglage                                                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Titres                         | Geist, interlettrage −0,025 em                                                                                                |
| Titres serrés (hero, sections) | Geist, interlettrage −0,04 em                                                                                                 |
| Hero                           | 88 px desktop, interligne 0,9, centré, équilibré                                                                              |
| Surtitre de section            | 11 px, graisse 500, capitales, interlettrage +0,14 em, couleur atténuée, précédé d’un point rond de 6,4 px rempli par l’éclat |
| Bouton                         | 14 px, graisse 500, hauteur 48 px, rayon 6 px                                                                                 |
| Rayon de base de l’UI          | 8 px                                                                                                                          |
| Largeur de contenu marketing   | 1280 px                                                                                                                       |
| Mot en éclat                   | dégradé découpé dans le texte, animé lentement (7 s) sur le hero                                                              |

Mots du hero qui tournent dans l’éclat : semantics, contracts, ownership, freshness, metrics. Le mot « with » est aussi dans l’éclat.

**À décider.** Geist peut rester la police d’interface. Le wordmark « Semforge » a besoin d’un dessin propre (lettres, chasse, graisse), pas d’un simple réglage CSS à −0,04 em.

## 6. Règles déjà posées (à respecter ou à remplacer explicitement)

1. L’éclat signe. Il ne colore pas les boutons.
2. Les boutons sont encre sur clair, ivoire sur sombre.
3. Les surfaces sont plates, filet 1 px, sans ombre portée douce.
4. Le mode sombre est le mode par défaut.
5. Un point d’éclat précède chaque surtitre et chaque libellé de groupe dans la barre latérale.
6. L’item de menu actif a un filet gauche de 3 px en couleur signal, et son icône passe en signal.

## 7. Ce qui n’est pas la marque

À ignorer : orange, vert, jaune et rose des graphiques (reste d’un template), gris zinc `#18181B` / `#FAFAFA` du paiement, et les gris neutres de l’interface générique (`#F4F4F5`, `#6B7280`). Ce ne sont pas des couleurs Semforge.

## 8. Livrables demandés

1. **Marque.** SVG maître du symbole, du wordmark, et du lockup horizontal. Versions : couleur (éclat sur la barre signature), encre seule, ivoire sur `#101013`, une couleur pour petit format.
2. **Favicon et icône d’app.** 16, 32, 180, 512 px. Le symbole doit rester lisible à 16 px, donc probablement sans dégradé à cette taille.
3. **Grille.** Zone de protection, taille minimale, version avec et sans wordmark.
4. **Un seul dégradé.** Une rampe documentée (stops, angle, usage clair, usage sombre). Si deux rampes restent nécessaires, dire pourquoi et quand utiliser laquelle.
5. **Palette fermée.** Fond, relevé, encre, ivoire, atténué, filet, signal, éclat. Un tableau hex / RVB / rôle, clair et sombre, sans couleur orpheline.
6. **Wordmark.** Dessin de « Semforge » (et, si utile, une version courte).
7. **Planche d’usage.** Hero, bouton, surtitre à point, barre latérale, fond sombre, fond clair. Une planche « à ne pas faire » : éclat en aplat de bouton, dégradé sur tout un titre, ombre douce, mélange noir neutre et bleu nuit.

**Critère de réussite.** À 16 px on reconnaît Semforge. Sur une slide et dans l’application, les mêmes cinq ou six couleurs suffisent. L’éclat reste rare.
