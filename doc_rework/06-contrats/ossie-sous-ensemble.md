# Ossie, sous-ensemble accepté

Les métriques d'un pack s'écrivent en Ossie, le format ouvert déjà utilisé par `data-plane/domains/*/metrics/*.ossie.yaml`. Le plane n'en accepte qu'un sous-ensemble, décrit par `contracts/schemas/ossie.schema.json` et par le contrôle de périmètre du moteur ([sémantique](../03-data-plane/semantique/README.md#périmètre)). Exemple complet : [métriques du pack Revenus SaaS](../05-packs/revenus-saas/metriques-et-tests.md).

## Accepté

| Élément                   | Règle                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `version`                 | Version du pack ; informative, la citation vient de la définition signée                                                                               |
| `name`, `description`     | `name` égal à l'`id` du pack                                                                                                                           |
| `ai_context.instructions` | Consignes pour l'assistant, en anglais                                                                                                                 |
| `datasets[]`              | `name`, `source` (table Gold du pack), `primary_key`, `description`, `fields[]`                                                                        |
| `fields[]`                | `name`, `datatype` facultatif, `expression` avec un seul dialecte `ANSI_SQL` qui nomme une colonne                                                     |
| `relationships[]`         | Fait → dimension, une colonne de chaque côté (`name`, `from`, `to`, `from_columns`, `to_columns`) ; reprises telles quelles dans le PBIP               |
| `metrics[]`               | `name` (`^[a-z][a-z0-9_]{1,40}$`), `description`, `datatype`, `expression` (`ANSI_SQL`, dans le périmètre), `ai_context.synonyms`, `custom_extensions` |

## Extension `Semforge`

Une entrée `custom_extensions` avec `vendor_name: Semforge` est **obligatoire** sur chaque métrique. `data` est une chaîne JSON :

| Clé                | Requise                | Valeurs                                                                                                                                             | Sert à                                                                |
| ------------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `format`           | oui                    | `currency`, `integer`, `decimal`, `percent`                                                                                                         | Arrondi du moteur, affichage, format DAX                              |
| `unit`             | oui                    | `EUR`, `accounts`, `%`…                                                                                                                             | Affichage, assistant                                                  |
| `currency`         | si `format = currency` | Code ISO 4217                                                                                                                                       | Affichage                                                             |
| `time_dimension`   | oui                    | `<dataset>.<field>` de type date                                                                                                                    | Bornage de la période                                                 |
| `time_aggregation` | oui                    | `sum` (un flux) ou `last` (un stock)                                                                                                                | Grains plus larges que le mois                                        |
| `dimensions`       | oui                    | Noms de champs du dataset du fait (`plan`, `account_name`), peut être vide ; un attribut d'une table de dimension est recopié dans le fait au build | Ventilations et filtres permis                                        |
| `label`            | non                    | `{en, fr}`                                                                                                                                          | Libellé par défaut ; la définition peut le remplacer (`metrics_meta`) |

Arrondi du moteur selon `format` : 2 décimales pour `currency`, 0 pour `integer`, 4 pour `decimal` et `percent` (un ratio entre 0 et 1, affiché en pourcentage).

## Refusé

- Plusieurs dialectes, ou un dialecte autre que `ANSI_SQL`.
- Une expression hors périmètre (fenêtre, sous-requête, jointure écrite, `UNION`, CTE, DDL, DML, `;`, commentaire).
- Une métrique qui référence une autre métrique : on écrit l'expression, ou on précalcule dans le Gold.
- Une relation plusieurs-à-plusieurs ou à clé composée.
- Les extensions d'autres éditeurs : ignorées à la lecture, refusées à la CI pour éviter qu'un pack s'appuie dessus.

## Qui lit quoi

| Lecteur                       | Utilise                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Moteur (`semantic/engine.py`) | Dataset du fait, expression, `time_dimension`, `time_aggregation`, `dimensions`, `format` ; jamais de jointure                |
| Assistant                     | `description`, `ai_context`, `label`, `unit`, `dimensions`                                                                    |
| PBIP                          | Expression traduite en DAX, `relationships`, `format`, `time_aggregation`, `label` ([PBIP](../03-data-plane/exports/pbip.md)) |
| `GET /v1/metrics`             | `name`, `label`, `unit`, `time_aggregation`, `dimensions`                                                                     |
