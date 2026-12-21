# Activation et liaisons

Une liaison dit, pour une entrée du pack, d'où viennent les lignes et comment lire leurs colonnes. Les liaisons font partie de la définition : elles sont signées avec les paramètres ([définition et signature](../semantique/definition-et-signature.md)).

## Format

```json
{
	"subscription_month": {
		"method": "table",
		"connection_id": "0193f0c8-6a1e-7c4d-9b2a-5f1e0d3c2b1a",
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
		"connection_id": "0193f0c8-6a1e-7c4d-9b2a-5f1e0d3c2b1a",
		"stream": "public.accounts",
		"columns": { "account_id": "id", "name": "name", "plan_id": "plan_id" }
	},
	"plan": {
		"method": "table",
		"connection_id": "0193f0c8-6a1e-7c4d-9b2a-5f1e0d3c2b1a",
		"stream": "public.plans",
		"columns": { "plan_id": "id", "name": "name" }
	}
}
```

Méthode `stripe` : la liaison ne nomme que la connexion ; les modèles `stripe` du pack savent lire les streams Stripe.

```json
{ "subscription_month": { "method": "stripe", "connection_id": "0193f0c9-…" } }
```

Les noms des colonnes canoniques et des constantes sont ceux du pack ([entrées et liaisons du pack Revenus SaaS](../../05-packs/revenus-saas/entrees-et-liaisons.md)).

## Validation

À chaque `PUT …/definition`, et de nouveau à l'étape `prepare` du build :

| Vérification                                                          | Problème signalé                                |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| L'entrée existe dans le pack, la méthode est admise                   | `unknown_input`, `method_not_allowed`           |
| La connexion existe dans le tenant, son connecteur va avec la méthode | `connection_not_found`, `connector_not_allowed` |
| Le stream existe dans la dernière découverte                          | `stream_not_found`                              |
| Chaque colonne canonique requise est liée à une colonne présente      | `column_missing`                                |
| Le type de la colonne source est compatible                           | `type_incompatible`                             |
| Les constantes sont déclarées par l'entrée et du bon type             | `unknown_constant`, `constant_invalid`          |
| Les colonnes que demande un paramètre choisi sont liées               | `parameter_needs_column`                        |
| `method: stripe` : la connexion a tous les streams demandés           | `stream_not_found`                              |

Un brouillon avec des problèmes s'enregistre (on travaille par étapes), mais ne se construit pas (`BINDING_INCOMPLETE` ou `BINDING_COLUMN_MISSING`). La réponse rend `validation: {ok, issues: [{input, column?, code, message}]}`.

Un stream lié est sélectionné automatiquement sur sa connexion : le prochain chargement le lira.

## Effets d'une liaison sur les données

La macro `bound_staging` ([projet dbt](../construction/projet-dbt.md#macros-du-socle)) applique la liaison à l'extraction épinglée :

1. renomme les colonnes source en colonnes canoniques ;
2. ajoute les constantes ;
3. convertit les types ; une conversion impossible écarte la ligne (`cast_failed`) ;
4. écarte les lignes dont une colonne requise est vide (`required_null`) ;
5. garde une ligne par clé de l'entrée, la plus récente (`duplicate_key` pour les autres).

Les lignes écartées vont dans les rejets du lot, avec leur règle. Le test `rejects_below` du pack bloque si la part écartée dépasse son seuil.

## Rapprochement d'identité (v1.1)

Quand le pack lie deux sources qui désignent les mêmes comptes sous des identifiants différents (application et Stripe, Stripe et HubSpot) :

- le pack déclare une entrée `account_match` ;
- le plane propose des paires par règles (identifiant Stripe porté par la société HubSpot, domaine d'adresse identique, nom normalisé identique) ;
- l'utilisateur accepte, refuse ou ajoute des paires ; elles sont stockées dans `plane.match_pairs` et leur liste fait partie de la définition signée (empreinte des paires) ;
- le build lit les paires acceptées comme une table de correspondance.

Ce qui disparaît du modèle actuel : le stockage des contrats et des paires dans le control plane (`MatchContract`, `MatchPair`) et la proposition par modèle de langage.
