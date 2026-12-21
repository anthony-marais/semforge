# Construction (run `build`)

Transformer les extractions liées en Gold, avec les choix de la définition, tester, puis publier d'un coup. Capacité `build`. Décisions : [ADR 03](../../02-architecture/decisions/adr-03-regles-metier-dans-le-pack.md), [ADR 04](../../02-architecture/decisions/adr-04-gold-reconstruit-signer-publie.md).

## Ce que le build lit

| Entrée                                 | D'où                                                                                     |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| Le pack, à la version de la définition | `data-plane/packs/<pack>/<version>/` dans l'image                                        |
| La définition                          | Cible `draft` : le brouillon. Cible `live` : la version signée en ligne                  |
| Les extractions                        | Pour chaque stream lié : la dernière extraction `landed`, **épinglée** au début du build |
| L'instant de référence                 | `as_of` = début du build, passé à dbt ; les modèles n'appellent jamais `now()`           |

Les identifiants d'extraction épinglés vont dans le lot (`gold_batches.extract_ids`) : on sait toujours d'où vient un chiffre, et on peut le refaire.

## Étapes

| Étape     | Fait                                                                                                                                    | Échec typique                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `prepare` | Vérifie les liaisons contre les manifestes, épingle les extractions, assemble le [projet dbt jetable](projet-dbt.md), écrit `vars.json` | `BINDING_INCOMPLETE`, `BINDING_COLUMN_MISSING`, `NO_EXTRACT`, `UPSTREAM_FAILED` |
| `dbt`     | `dbt build` en sous-processus, sur un fichier DuckDB du dossier temporaire ; lit `run_results.json`                                     | `DBT_COMPILE_ERROR`, `DBT_RUNTIME_ERROR`, `TEST_BLOCKING_FAILED`                |
| `export`  | Écrit les modèles `silver` et les rejets en Parquet sous le lot ; envoie `manifest.json` et `run_results.json` dans `runs/<run_id>/`    | `STORAGE_UNAVAILABLE`                                                           |
| `publish` | Copie les modèles `gold` dans `g_<tenant>__<domain>__next`, pose index et droits, bascule ([publication](publication-gold.md))          | `PUBLISH_FAILED`, `DEFINITION_CHANGED`                                          |

À la fin : une ligne `plane.gold_batches`, l'usage du run, et un événement (`build.published` ou `run.failed`).

## Tests

- Les tests dbt de sévérité `error` sont **bloquants** : s'il en échoue un, l'étape `publish` n'a pas lieu et le Gold ne change pas.
- Les tests de sévérité `warn` passent ; ils donnent la qualité `warning` du lot et sont listés à côté des chiffres.
- Chaque résultat de test (nom, sévérité, statut, nombre de lignes en défaut) est gardé dans `gold_batches.tests`.

## Déterminisme

Même pack, même définition, mêmes extractions, même `as_of` : mêmes tables Gold, ligne pour ligne. Règles d'écriture qui le garantissent : [projet dbt](projet-dbt.md#règles-décriture-du-sql-dun-pack). Un test de la CI construit deux fois la recette et compare les empreintes des tables de faits.

## Budget

| Cas                                     | Cible                          |
| --------------------------------------- | ------------------------------ |
| Recette complète (220 comptes, 24 mois) | < 60 s, dont publication < 5 s |
| Mémoire d'un build                      | < 1 Go                         |

## Pages

- [Projet dbt](projet-dbt.md) : socle partagé, macros, variables, règles d'écriture.
- [Publication Gold](publication-gold.md) : schémas, droits, bascule, signature, retour arrière.
