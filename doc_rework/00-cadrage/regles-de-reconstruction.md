# Règles de reconstruction

Deux listes. Les invariants viennent des principes actuels (`docs/08-reference/principes.md`) et ne se négocient pas. Les règles de simplicité sont nouvelles : elles empêchent la nouvelle app de reprendre le poids de l'ancienne.

## Invariants

1. **Deux plans, deux bases.** Aucune jointure entre la base du control plane et celle du data plane.
2. **Le control plane ne stocke ni ligne de donnée client ni secret de source.** Il les fait transiter au plus une fois (saisie d'un secret), sans les écrire.
3. **Un chiffre sort de `query_metric` sur le Gold.** Il porte la version de la définition, le lot Gold, la fraîcheur et la qualité.
4. **L'IA ne produit jamais un chiffre.** Le modèle choisit un outil ; le nombre vient du résultat de l'outil.
5. **Le Bronze est une copie fidèle, en ajout seul.** On reconstruit depuis le Bronze, jamais en relisant la source pendant un build.
6. **Les tests bloquent avant toute publication.** Le Gold en ligne ne change pas sans laisser le précédent (`__prev`).
7. **Un tenant = un préfixe de lac, des schémas Gold, un rôle de lecture.** L'identité du tenant vient seulement du jeton.
8. **Même Bronze et même définition donnent le même Gold.** Aucun `now()`, aucun ordre implicite dans les modèles.
9. **Licences permissives dans le produit** (Apache 2.0, MIT, BSD, PostgreSQL). Une dépendance copyleft reste hors de l'image.
10. **Aucun secret dans git, les journaux, la file ou les charges utiles des runs.**
11. **UE par défaut pour l'hébergé.** Un plane chez le client n'ouvre aucun port entrant.
12. **Une décision structurante = un ADR** dans [decisions](../02-architecture/decisions/README.md).

## Règles de simplicité

1. **Un seul chemin par besoin.** Un deuxième chemin demande un ADR qui date le retrait du premier.
2. **Pas de code « au cas où ».** Une option sans utilisateur nommé n'entre pas (bus d'événements, format de table, catalogue externe).
3. **Pas de réexport ni de module de compatibilité.** On déplace et on met à jour les imports.
4. **Une donnée a un propriétaire.** L'autre plan la lit par l'API ; il ne la copie pas.
5. **Une règle métier a une seule maison : le pack** (SQL et paramètres signés). Aucune règle de calcul dans le code Python du plane ni dans le TypeScript de l'app.
6. **Pas de pièce sans consommateur.** Un rôle sans écran, un événement sans lecteur, une table sans requête ne se construisent pas.
7. **Pas de générateur avant trois cas écrits à la main.** Le seul générateur de la v1 transforme une liaison de colonnes en modèle de staging.
8. **Une tranche à la fois**, chacune finit par une preuve rejouable.
9. **Les modules se nomment par capacité** (connexions, runs, construction), pas par couche technique. Un fichier qui dépasse ~400 lignes se découpe.
10. **Une erreur a un code.** Pas de message libre sans code dans l'API ; l'écran traduit le code.

## Façon de travailler

Le nouveau dépôt garde le Git Flow actuel :

- `develop` intègre ; `main` ne reçoit qu'une `release/vX.Y.Z` ou un `hotfix/*`, puis un tag ;
- une branche par tranche : `impl/r<N>-<slug>` depuis `develop`, fusion par commit de merge ;
- types de commit : `feat`, `fix`, `docs`, `build`, `test`, `merge` ;
- jamais de `--no-verify`, jamais de force-push sur `main` ou `develop`.
