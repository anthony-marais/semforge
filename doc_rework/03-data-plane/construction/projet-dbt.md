# Projet dbt

Chaque build assemble un projet dbt jetable dans son dossier temporaire : le socle partagé (`data-plane/dbt/`) plus les modèles du pack. Rien n'est partagé entre deux builds.

## Assemblage (`build/project.py`)

```text
<tmp>/<run_id>/project/
├── dbt_project.yml        copié du socle
├── profiles.yml           généré : DuckDB local + accès au lac
├── macros/                copiées du socle
├── tests/generic/         copiés du socle
├── models/                copiés du pack : staging/, intermediate/, gold/
├── tests/                 copiés du pack (tests singuliers)
└── vars.json              généré
```

`profiles.yml` généré :

```yaml
semforge:
  target: build
  outputs:
    build:
      type: duckdb
      path: "<tmp>/<run_id>/build.duckdb"
      threads: 2
      extensions: [httpfs]
      settings:
        s3_endpoint: "<S3_ENDPOINT sans schéma>"
        s3_region: "<S3_REGION>"
        s3_url_style: path
        s3_use_ssl: true
        s3_access_key_id: "<injecté par variable d'environnement du sous-processus>"
        s3_secret_access_key: "<idem>"
```

## Variables (`vars.json`)

```json
{
	"tenant": "t4k9m2x7q1ab",
	"domain": "saas_revenue",
	"as_of": "2026-11-26T05:00:00Z",
	"pack_version": "1.0.0",
	"definition": { "version": 4, "content_hash": "sha256:…" },
	"inputs": {
		"subscription_month": {
			"method": "table",
			"files": ["s3://lake/t4k9m2x7q1ab/bronze/…/part-0000.parquet"],
			"columns": {
				"account_id": "account_id",
				"month": "month",
				"is_active": "active",
				"seats": "seats",
				"unit_price_cents": "seat_cents",
				"billing_interval": "interval",
				"currency": "currency",
				"discount_rate": "discount",
				"is_trial": "in_trial",
				"is_paused": "paused"
			},
			"constants": { "annual_billed_months": 10 },
			"key": ["account_id", "month"]
		},
		"account": {
			"method": "table",
			"files": ["…"],
			"columns": { "account_id": "id", "name": "name", "plan_id": "plan_id" },
			"key": ["account_id"]
		},
		"plan": {
			"method": "table",
			"files": ["…"],
			"columns": { "plan_id": "id", "name": "name" },
			"key": ["plan_id"]
		}
	},
	"params": {
		"annual_normalization": "divide_by_12",
		"discount": "deduct_while_active",
		"trial": "exclude_until_paid",
		"paused": "exclude",
		"unpaid": "include_until_cancel",
		"currency_conversion": {
			"method": "fixed_rates",
			"rates": { "USD": "0.92" }
		}
	}
}
```

## Macros du socle

| Macro                                | Rôle                                                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bronze(input)`                      | `read_parquet([...fichiers épinglés...], union_by_name = true)` pour l'entrée                                                                                                                                      |
| `bound_staging(input, spec)`         | **Le seul générateur** : renomme selon la liaison, applique les constantes, type les colonnes selon l'entrée canonique du pack, garde la dernière ligne par clé (`QUALIFY row_number() … = 1` sur `_extracted_at`) |
| `bound_rejects(input, spec)`         | Les lignes écartées par `bound_staging`, avec la règle (`required_null`, `cast_failed`, `duplicate_key`)                                                                                                           |
| `param(name)`                        | Lit un paramètre ; échoue à la compilation si le nom n'est pas déclaré par le pack                                                                                                                                 |
| `fx_to_eur(amount, currency, month)` | Conversion selon `currency_conversion` : taux fixes du paramètre, ou table de taux liée                                                                                                                            |
| `month_series(start, end)`           | Calendrier mensuel, bornes incluses                                                                                                                                                                                |

## Tests génériques du socle

| Test                          | Vérifie                                                             |
| ----------------------------- | ------------------------------------------------------------------- |
| `unique_combination(columns)` | Unicité d'un grain composé                                          |
| `non_negative(column)`        | Aucune valeur négative                                              |
| `balanced_movements(…)`       | Somme des mouvements d'un mois = variation du stock entre deux mois |
| `rejects_below(ratio)`        | Part des lignes rejetées sous un seuil                              |

## Règles d'écriture du SQL d'un pack

1. Pas de `now()`, `current_date`, `random()` : utiliser `var('as_of')`.
2. Toute fonction de fenêtre a un `ORDER BY` total (clé + `_extracted_at` + `_extract_id`).
3. Montants : unités mineures en `BIGINT` tant qu'on ne divise pas ; dès qu'on divise (annuel, remise, change), euros en `DECIMAL(20,8)`, sans arrondi. L'arrondi au centime se fait une seule fois, par le moteur sémantique, sur le total demandé : c'est ce que fait l'oracle de la recette. Le Gold n'arrondit pas.
4. Matérialisation : `staging` et `intermediate` en vues, `gold` en tables.
5. Tags : `silver` sur ce qui doit être exporté pour l'audit, `gold` sur ce qui est publié.
6. Pas d'accès réseau autre que le lac ; pas de `ATTACH` dans un modèle.
7. Chaque modèle `gold` a une description et ses colonnes documentées dans un `schema.yml` : c'est la source des descriptions du PBIP et du lignage.

## Lancement (`build/dbt.py`)

```bash
dbt build --project-dir <tmp>/project --profiles-dir <tmp>/project \
          --vars "$(cat <tmp>/project/vars.json)" --target build --fail-fast
```

- Sous-processus avec un environnement minimal : identifiants S3 et rien d'autre.
- Le code de sortie et `run_results.json` décident : modèle en erreur → `DBT_RUNTIME_ERROR` ; test `error` en échec → `TEST_BLOCKING_FAILED`.
- Le journal dbt est recopié dans `plane.run_logs` après filtrage.

## Dans la CI

Pour chaque pack : `dbt parse`, puis `dbt build` sur les fixtures du pack (stockage local, sans Postgres ni S3), puis comparaison avec les attendus. C'est le test le plus important d'un pack ([stratégie de tests](../../07-qualite/strategie-de-tests.md)).
