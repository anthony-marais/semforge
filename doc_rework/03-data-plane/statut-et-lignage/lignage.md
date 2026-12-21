# Lignage

Le chemin d'un chiffre, de la source à la métrique, pour un lot donné. Calculé à la lecture à partir de ce que le build a gardé ; rien de plus n'est stocké.

`GET /v1/domains/{domain}/lineage?target=live|draft`

## Sources du graphe

| Morceau                          | D'où                                           |
| -------------------------------- | ---------------------------------------------- |
| Connexions, streams              | `plane.connections`, `plane.streams`           |
| Extractions lues                 | `gold_batches.extract_ids` et `plane.extracts` |
| Entrées et liaisons              | La définition du lot (`definition_version`)    |
| Modèles dbt et leurs dépendances | `runs/<run_id>/manifest.json` dans le lac      |
| Tables Gold                      | Modèles tagués `gold` du manifeste             |
| Métriques                        | Datasets Ossie du pack                         |
| Rapports                         | Visuels des rapports du pack                   |

## Réponse

```json
{
	"batch": {
		"batch_id": "…",
		"definition_version": 3,
		"built_at": "…",
		"target": "live"
	},
	"nodes": [
		{
			"id": "connection:0193f0c8",
			"kind": "connection",
			"label": "App database"
		},
		{
			"id": "stream:0193f0c8:public.subscription_month",
			"kind": "stream",
			"label": "public.subscription_month"
		},
		{
			"id": "extract:0193f1aa",
			"kind": "extract",
			"label": "26/11 05:01",
			"meta": { "rows": 5280 }
		},
		{
			"id": "input:subscription_month",
			"kind": "input",
			"label": "subscription_month"
		},
		{
			"id": "model:stg_subscription_month",
			"kind": "model",
			"label": "stg_subscription_month"
		},
		{
			"id": "table:fact_mrr_month",
			"kind": "table",
			"label": "fact_mrr_month",
			"meta": { "rows": 5280 }
		},
		{
			"id": "metric:mrr",
			"kind": "metric",
			"label": "MRR",
			"meta": { "version": "mrr@3" }
		},
		{ "id": "report:signed_mrr", "kind": "report", "label": "Signed MRR" }
	],
	"edges": [
		{
			"from": "connection:0193f0c8",
			"to": "stream:0193f0c8:public.subscription_month"
		},
		{
			"from": "stream:0193f0c8:public.subscription_month",
			"to": "extract:0193f1aa"
		},
		{ "from": "extract:0193f1aa", "to": "input:subscription_month" },
		{
			"from": "input:subscription_month",
			"to": "model:stg_subscription_month"
		},
		{ "from": "model:stg_subscription_month", "to": "table:fact_mrr_month" },
		{ "from": "table:fact_mrr_month", "to": "metric:mrr" },
		{ "from": "metric:mrr", "to": "report:signed_mrr" }
	]
}
```

## Limites v1

- Lignage au niveau des tables, pas des colonnes.
- Pas d'export OpenLineage ni de catalogue externe (OpenMetadata est retiré). À revoir quand un client veut pousser le lignage dans son catalogue.
- Un lot dont le manifeste a été purgé (rétention) montre le graphe sans les modèles intermédiaires.

## Ce qui disparaît

`GET /v1/lineage/flux` et `GET /v1/lineage/openlineage/{load_id}`, et le stockage d'événements de lignage : le graphe se déduit du lot.
