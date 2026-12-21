# Rapports

Un rapport du pack ne contient aucun chiffre : il nomme des métriques, des dimensions et des visuels ([contrat](../../06-contrats/rapport-json.md)).

## `signed_mrr` — `1.0.0`

Reprend `reports/signed_mrr.json` et y ajoute les clients payants et les filtres.

| Visuel          | Métrique                 | Lecture                  | Forme   |
| --------------- | ------------------------ | ------------------------ | ------- |
| MRR             | `mrr`                    | Dernier mois de la plage | `kpi`   |
| ARR             | `arr`                    | Dernier mois de la plage | `kpi`   |
| Paying accounts | `paying_accounts`        | Dernier mois de la plage | `kpi`   |
| MRR by month    | `mrr`                    | Série mensuelle          | `bar`   |
| MRR by plan     | `mrr` ventilé par `plan` | Dernier mois de la plage | `table` |

- Phrase de lecture : « Each figure is the latest month of the range, not the sum of the months. »
- Filtres : plage de mois (12 derniers par défaut), `plan`, `currency`.
- Pied : citation et fraîcheur de chaque visuel.

```json
{
	"id": "signed_mrr",
	"domain": "saas_revenue",
	"title": { "en": "Signed MRR", "fr": "MRR signé" },
	"sentence": {
		"en": "Each figure is the latest month of the range, not the sum of the months.",
		"fr": "Chaque chiffre est celui du dernier mois de la plage, pas la somme des mois."
	},
	"filters": [
		{ "id": "period", "kind": "month_range", "default": "last_12_months" },
		{ "id": "plan", "kind": "dimension", "dimension": "plan" },
		{ "id": "currency", "kind": "dimension", "dimension": "currency" }
	],
	"visuals": [
		{ "id": "mrr", "metric": "mrr", "visual": "kpi" },
		{ "id": "arr", "metric": "arr", "visual": "kpi" },
		{ "id": "paying", "metric": "paying_accounts", "visual": "kpi" },
		{
			"id": "mrr_by_month",
			"metric": "mrr",
			"visual": "bar",
			"grain": "month"
		},
		{
			"id": "mrr_by_plan",
			"metric": "mrr",
			"visual": "table",
			"group_by": ["plan"]
		}
	]
}
```

La lecture « dernier mois » ne se déclare plus dans le rapport (`"reading": "stock"` aujourd'hui) : elle vient de `time_aggregation: last` de la métrique, et vaut partout, rapport, assistant et PBIP.

## `board_monthly` — `1.1.0`

Le rapport du conseil d'administration, en une page :

- MRR et ARR, avec la cascade du mois : MRR du mois précédent, nouveau, réactivation, expansion, contraction, churn, MRR du mois ;
- clients payants et churn logo sur 12 mois ;
- NRR et GRR sur 12 mois glissants ;
- les 10 plus fortes expansions et les 10 plus forts churns du mois, par compte (`group_by: ["account_name"]`, `top: {"n": 10, "order": "desc"}`) ;
- fraîcheur et version de chaque métrique en pied de page.

Il se lit à l'écran, s'imprime en PDF et se compile en PBIP.
