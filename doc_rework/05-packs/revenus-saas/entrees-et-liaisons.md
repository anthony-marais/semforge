# Entrées et liaisons

Ce que le pack attend, sous des noms canoniques. Une liaison relie chaque entrée à un stream du tenant ([format d'une liaison](../../03-data-plane/packs/activation-et-liaisons.md)).

## `subscription_month` — requise

L'état de chaque abonnement d'un compte à la fin de chaque mois. Grain : un compte, un mois. Clé : `account_id`, `month`.

### Méthode `table`

Connecteurs admis : `postgres`, `csv`. Indices de nom : `subscription_month`, `subscriptions_monthly`, `mrr_input`.

| Colonne canonique      | Type    | Requise    | Sens                                                     | Recette (`public.subscription_month`)            |
| ---------------------- | ------- | ---------- | -------------------------------------------------------- | ------------------------------------------------ |
| `account_id`           | string  | oui        | Compte client                                            | `account_id`                                     |
| `month`                | date    | oui        | Premier jour du mois                                     | `month`                                          |
| `is_active`            | boolean | oui        | Abonnement actif le dernier jour du mois                 | `active`                                         |
| `seats`                | integer | oui        | Quantité facturée                                        | `seats`                                          |
| `unit_price_cents`     | integer | oui        | Prix mensuel d'une unité, hors taxes, en unités mineures | `seat_cents`                                     |
| `billing_interval`     | string  | oui        | `month` ou `year`                                        | `interval`                                       |
| `currency`             | string  | oui        | Code ISO 4217, mis en majuscules au staging              | `currency` (`eur`, `usd`)                        |
| `discount_rate`        | decimal | non (0)    | Remise en cours, entre 0 et 1                            | `discount`                                       |
| `is_trial`             | boolean | non (faux) | En essai à la fin du mois                                | `in_trial`                                       |
| `is_paused`            | boolean | non (faux) | En pause à la fin du mois                                | `paused`                                         |
| `is_unpaid`            | boolean | non (faux) | Facture échue impayée à la fin du mois                   | —                                                |
| `billing_anchor_month` | integer | non        | Mois (1 à 12) où l'annuel est facturé                    | — (à ajouter en R5 : mois de création du compte) |
| `plan_id`              | string  | non        | Plan du compte ce mois-là                                | —                                                |

| Constante              | Type    | Défaut | Sens                                                   | Recette                           |
| ---------------------- | ------- | ------ | ------------------------------------------------------ | --------------------------------- |
| `annual_billed_months` | integer | 12     | Nombre de mois facturés pour un an d'abonnement annuel | 10 (« un annuel coûte dix mois ») |

### Méthode `stripe`

Connecteur `stripe`. Streams lus : `customer`, `subscription`, `subscription_item`, `price`, `coupon`, `invoice`, `invoice_line`. La liaison ne nomme que la connexion ; les modèles `stg_stripe__*` du pack produisent les mêmes colonnes canoniques ([calcul](calcul-du-mrr.md#méthode-stripe)).

Limites de `1.0.0` : `is_paused` vaut toujours faux (l'historique des pauses n'est pas dans l'API), donc l'option `paused: include` est grisée ; `plan_id` vient du produit du prix.

## `account` — facultative

| Colonne canonique | Type   | Requise | Recette (`public.accounts`) |
| ----------------- | ------ | ------- | --------------------------- |
| `account_id`      | string | oui     | `id`                        |
| `name`            | string | non     | `name`                      |
| `plan_id`         | string | non     | `plan_id`                   |

Sans cette entrée, le nom du compte vaut son identifiant. Avec la méthode `stripe`, les comptes viennent de `customer`.

## `plan` — facultative

| Colonne canonique | Type   | Requise | Recette (`public.plans`) |
| ----------------- | ------ | ------- | ------------------------ |
| `plan_id`         | string | oui     | `id`                     |
| `name`            | string | oui     | `name`                   |

Le plan d'un compte un mois donné : `subscription_month.plan_id` s'il est lié, sinon `account.plan_id`, sinon `unknown`.

## Entrées de la v1.1

| Entrée                                        | Sert à                                                            |
| --------------------------------------------- | ----------------------------------------------------------------- |
| `crm_company` (HubSpot `companies`)           | Segment, pays, propriétaire du compte                             |
| `account_match`                               | Paires validées entre identifiants (application, Stripe, HubSpot) |
| `fx_rate` (table ou CSV : devise, mois, taux) | Option `monthly_rates` de la conversion                           |

## Liaison de la recette

```json
{
	"subscription_month": {
		"method": "table",
		"connection_id": "<app>",
		"stream": "public.subscription_month",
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
		"constants": { "annual_billed_months": 10 }
	},
	"account": {
		"method": "table",
		"connection_id": "<app>",
		"stream": "public.accounts",
		"columns": { "account_id": "id", "name": "name", "plan_id": "plan_id" }
	},
	"plan": {
		"method": "table",
		"connection_id": "<app>",
		"stream": "public.plans",
		"columns": { "plan_id": "id", "name": "name" }
	}
}
```

La détection doit proposer cette liaison sans retouche, sauf la constante `annual_billed_months`, que l'intégrateur saisit : rien dans les données ne dit qu'un annuel coûte dix mois.
