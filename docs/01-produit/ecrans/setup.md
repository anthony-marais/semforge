# Écran — Setup

`/dashboard/setup`. Parcours unique en cinq étapes : Sources, Pack, Bind, Check, Sign. L’étape courante est marquée. Pas de faux « done » tant que des identités restent ouvertes.

Les anciennes URLs `/dashboard/sources`, `/dashboard/packs` et `/dashboard/domains` redirigent ici.

Check : file d’identités (recherche, filtre, noms, décision Same account / Narrower / Still open). Sans brouillon : « Signed, nothing to compare », live octobre 63 696,59 €.

Bind : libellé humain à côté du nom canonique, aperçu 5 lignes, phrase d’effet sous chaque paramètre.

Sign : hash complet, 2FA, historique version / statut / hash. Save draft et Build draft seulement s’il y a un brouillon.

Le `reader` voit seulement la définition signée.

**Preuve** : un intégrateur enchaîne les cinq étapes sans quitter Setup. « Use this pack » sur 1.1.0 ouvre un brouillon ; le live reste 1.0.0. Rien n’est publié sans signature.
