# query_metric

La seule fonction qui rend un chiffre. L'écran, l'export PDF, l'assistant et la recette passent par elle. Power BI lit le même Gold avec les mêmes définitions, compilées dans le PBIP.

`POST /v1/metrics/query`

## Demande

```json
{
	"metric": "mrr",
	"period": { "from": "2026-03", "to": "2026-03" },
	"grain": "month",
	"group_by": ["plan"],
	"filters": { "plan": { "in": ["Pro", "Business"] } },
	"compare_previous": false,
	"target": "live"
}
```

| Champ              | Règle                                                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metric`           | Une métrique d'un domaine signé du tenant (`METRIC_NOT_SIGNED` sinon)                                                                                                                        |
| `period`           | Mois inclus, `YYYY-MM` ; par défaut les 12 derniers mois du lot                                                                                                                              |
| `grain`            | `month` (défaut), `quarter`, `year`, `total`                                                                                                                                                 |
| `group_by`         | 0 à 2 dimensions déclarées par la métrique                                                                                                                                                   |
| `filters`          | `eq` ou `in` sur des dimensions déclarées                                                                                                                                                    |
| `compare_previous` | Ajoute la valeur de la période précédente de même longueur                                                                                                                                   |
| `target`           | `live` (défaut) ; `draft` demande `metric.read_draft` (rôles plane `editor` et `admin`, soit integrator, admin et owner dans l'app)                                                          |
| `compare_target`   | `live`, seulement avec `target: draft` : ajoute la valeur signée en regard de celle du brouillon. Exclusif de `compare_previous`                                                             |
| `top`              | v1.1, avec `group_by` : `{"n": 1 à 25, "order": "desc" ou "asc"}`, les n lignes de plus forte (ou plus faible) valeur de chaque période ; à égalité, l'ordre des clés de dimension départage |

Avec `compare_previous` ou `compare_target`, chaque ligne porte aussi `compare_value` et `delta` (chaînes décimales), et la réponse une seconde citation, `compare_citation`. L'écart est calculé ici, jamais par l'écran.

## Réponse

```json
{
	"metric": "mrr",
	"label": "MRR",
	"unit": "EUR",
	"format": "currency",
	"time_aggregation": "last",
	"rows": [
		{ "period": "2026-03", "plan": "Pro", "value": "21480.10" },
		{ "period": "2026-03", "plan": "Business", "value": "30112.75" }
	],
	"citation": {
		"version": "mrr@3",
		"definition_version": 3,
		"content_hash": "sha256:9f2c…",
		"signed_at": "2026-11-20T14:02:11Z",
		"signed_by": "usr_…",
		"batch_id": "0193f1d2-…",
		"built_at": "2026-11-26T05:03:40Z",
		"data_as_of": "2026-11-26T05:00:12Z",
		"quality": "ok",
		"warnings": []
	},
	"sql_hash": "sha256:41ab…"
}
```

- Les valeurs sont des **chaînes décimales** : aucun flottant entre le plane et l'écran.
- `data_as_of` est l'horodatage de l'extraction la plus ancienne lue par le lot : la fraîcheur honnête.
- `quality` vaut `warning` si un test non bloquant a échoué ; `warnings` les nomme.
- `sql_hash` identifie la requête compilée : il sert aux tests et au support, pas à l'utilisateur.
- Sur la cible `draft`, la citation porte `"version": "mrr@draft-4"` et pas de `signed_at`.

## Règles

1. Lecture seule, rôle `g_<tenant>_live` ou `g_<tenant>_draft`, `statement_timeout` 10 s ([publication](../construction/publication-gold.md#lecture)) ; au-delà, `QUERY_TIMEOUT`.
2. Une métrique dont le domaine n'a pas de lot en ligne : `NO_LIVE_BATCH`.
3. Un stock (`last`) au grain `quarter`, `year` ou `total` prend le dernier mois de la période, jamais la somme.
4. Une ventilation rend au plus 1 000 lignes ; au-delà, la demande est refusée (`VALIDATION_FAILED`), elle ne tronque pas en silence. `top` est la seule façon de demander moins de lignes.
5. Pas de cache en v1 : le Gold du wedge tient en quelques milliers de lignes. Revoir si le p95 dépasse 300 ms.
6. Chaque appel compte dans `tenant_usage.queries`.

## Erreurs

| Code                | Quand                                                                         |
| ------------------- | ----------------------------------------------------------------------------- |
| `METRIC_NOT_SIGNED` | Métrique inconnue, d'un domaine non signé, ou brouillon demandé sans le droit |
| `NO_LIVE_BATCH`     | Domaine signé mais aucun lot en ligne (premier build en échec)                |
| `UNKNOWN_DIMENSION` | Ventilation ou filtre sur une dimension non déclarée                          |
| `OUT_OF_PERIMETER`  | Grain ou construction que le moteur ne compile pas                            |
| `VALIDATION_FAILED` | Période mal formée, plus de 2 dimensions, plus de 1 000 lignes                |
| `QUERY_TIMEOUT`     | La requête a dépassé 10 s                                                     |

## Tests qui la gardent

- Recette : chaque mois de `mrr` égale `expected_mrr.json` ; `arr` égale 12 × `mrr` arrondi ; `paying_accounts` égale l'oracle.
- Unitaires : compilation de chaque forme de demande en SQL attendu (instantanés), stock au trimestre, filtres, refus.
- Suite d'attaque : un jeton du tenant A ne lit jamais le Gold de B, même avec un nom de schéma forgé dans un filtre.
