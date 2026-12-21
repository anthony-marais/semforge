# Statut (capacité `status`)

Une seule lecture pour savoir si les chiffres sont à jour et, sinon, pourquoi. Elle nourrit l'accueil et l'écran de surveillance du control plane ; les alertes, elles, viennent des événements.

`GET /v1/status`

## Réponse

```json
{
	"tenant": "t4k9m2x7q1ab",
	"generated_at": "2026-11-26T07:15:00Z",
	"connections": [
		{
			"id": "0193f0c8-…",
			"name": "App database",
			"connector": "postgres",
			"last_test": { "at": "2026-11-26T05:00:02Z", "code": null },
			"last_load": {
				"run_id": "…",
				"status": "succeeded",
				"finished_at": "2026-11-26T05:01:10Z",
				"error_code": null
			},
			"streams_selected": 3
		}
	],
	"domains": [
		{
			"domain": "saas_revenue",
			"state": "signed",
			"signed_version": 3,
			"live": {
				"batch_id": "…",
				"built_at": "2026-11-26T05:03:40Z",
				"data_as_of": "2026-11-26T05:00:12Z",
				"quality": "ok"
			},
			"draft": null,
			"last_refresh": {
				"run_id": "…",
				"status": "succeeded",
				"finished_at": "2026-11-26T05:03:41Z",
				"error_code": null
			},
			"next_due_at": "2026-11-27T05:00:00Z",
			"freshness": "fresh"
		}
	],
	"runs": { "queued": 0, "running": 0, "failed_24h": 0 },
	"events": { "pending": 0, "dead": 0 }
}
```

## Fraîcheur

| Valeur   | Condition                                                                                                                                                | Affichage                       |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `fresh`  | Le dernier rafraîchissement dû a réussi                                                                                                                  | Rien de plus que l'heure du lot |
| `late`   | Le lot en ligne a plus de deux fois l'âge de la cadence (48 h pour un rafraîchissement quotidien) ; c'est aussi le seuil de l'événement `freshness.late` | Pastille orange                 |
| `stale`  | Le dernier rafraîchissement a échoué ; le lot en ligne est le précédent                                                                                  | Bandeau, et la cause            |
| `manual` | Domaine sans planification                                                                                                                               | L'heure du lot seulement        |

`state` est l'état du domaine décrit dans [packs](../packs/README.md#état-dun-domaine).

## Vue d'un `reader`

Domaines signés seulement, avec `state`, `live.built_at`, `live.data_as_of`, `live.quality` et `freshness`. Pas de connexions, pas de runs.

## Coût

Une requête par bloc (connexions, domaines, runs), sur des index existants. Cible : < 100 ms pour un tenant de la taille du wedge.

## Page

- [Lignage](lignage.md) : d'où vient chaque chiffre d'un lot.
