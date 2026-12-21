# Rapport (`reports/*.json`)

Un rapport décrit quoi montrer, jamais un chiffre. Validé par `contracts/schemas/report.schema.json`. Servi par `POST /v1/reports/{id}/data` ([rapports et exports](../03-data-plane/exports/README.md)) ; exemple : [`signed_mrr`](../05-packs/revenus-saas/rapports.md).

## Clés

| Clé        | Type       | Requise | Règle                                                   |
| ---------- | ---------- | ------- | ------------------------------------------------------- |
| `id`       | string     | oui     | `^[a-z][a-z0-9_]{2,40}$`, unique dans le pack           |
| `domain`   | string     | oui     | `id` du pack                                            |
| `title`    | `{en, fr}` | oui     | —                                                       |
| `sentence` | `{en, fr}` | non     | Phrase de lecture sous le titre                         |
| `filters`  | liste      | non     | Voir plus bas                                           |
| `visuals`  | liste      | oui     | De 1 à 12 ; l'ordre de la liste est l'ordre d'affichage |

## `filters[]`

| `kind`        | Clés                                                             | Effet                                                                      |
| ------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `month_range` | `id`, `default` (`last_12_months`, `last_month`, `year_to_date`) | Période de chaque visuel                                                   |
| `dimension`   | `id`, `dimension`                                                | Filtre `in` sur la dimension, pour les visuels dont la métrique la déclare |

## `visuals[]`

| Clé        | Requise | Règle                                                                                    |
| ---------- | ------- | ---------------------------------------------------------------------------------------- |
| `id`       | oui     | Unique dans le rapport                                                                   |
| `metric`   | oui     | Une métrique du même pack                                                                |
| `visual`   | oui     | `kpi`, `bar`, `line`, `table`                                                            |
| `title`    | non     | `{en, fr}` ; par défaut, le libellé de la métrique                                       |
| `grain`    | non     | `month` (défaut pour `bar` et `line`), `quarter`, `year` ; un `kpi` lit toute la période |
| `group_by` | non     | 0 à 2 dimensions déclarées par la métrique ; `kpi` n'en a pas                            |
| `top`      | non     | `{n, order}` avec `group_by` (v1.1)                                                      |
| `compare`  | non     | `previous` : valeur de la période précédente et écart, calculés par le plane             |
| `width`    | non     | `full` ou `half` (défaut `half` pour `kpi`, `full` sinon)                                |

Un `kpi` sur une métrique `last` montre le dernier mois de la période ; sur une métrique `sum`, la somme de la période. Le rapport ne le déclare pas : c'est la métrique qui le dit.

## Contrôles du registre

- Chaque `metric` existe dans le pack ; chaque dimension de `group_by` et de filtre est déclarée par la métrique visée.
- Au plus 12 visuels.
- Aucune valeur numérique hors `top.n` et des bornes de schéma : un nombre écrit dans un titre fait échouer la CI.

## Ce qui a disparu

`modelId`, `freshness`, `dimensions` de niveau rapport, `widgets[].reading`, `format`, `currency`, `unit` : la métrique porte ces informations, le rapport ne les répète pas.
