# Choix signés

Les lignes que le sponsor signe. Chaque paramètre a une question, un défaut, des options expliquées, et les colonnes dont une option a besoin. Les textes d'explication servent à l'écran de signature et à l'assistant (« Pourquoi ce MRR diffère de Stripe ? »).

## Paramètres de `1.0.0`

| Paramètre              | Question                                        | Défaut                                             | Autre option                                                    | Colonne requise par l'autre option |
| ---------------------- | ----------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------- |
| `annual_normalization` | Comment compter un abonnement annuel ?          | `divide_by_12` : prix annuel / 12 chaque mois      | `full_in_billing_month` : prix annuel entier le mois de facture | `billing_anchor_month`             |
| `discount`             | Les remises réduisent-elles le MRR ?            | `deduct_while_active`                              | `ignore` (MRR « catalogue »)                                    | —                                  |
| `trial`                | Un essai compte-t-il ?                          | `exclude_until_paid`                               | `include_at_planned_price`                                      | —                                  |
| `paused`               | Un abonnement en pause compte-t-il ?            | `exclude`                                          | `include`                                                       | `is_paused` lié (méthode `table`)  |
| `unpaid`               | Un impayé compte-t-il ?                         | `include_until_cancel`                             | `exclude_from_first_failure`                                    | `is_unpaid`                        |
| `currency_conversion`  | Comment convertir les autres devises en euros ? | `fixed_rates` : un taux par devise, saisi et signé | `monthly_rates` (v1.1) : table de taux liée                     | `fx_rate`                          |

`fixed_rates` n'a pas de taux par défaut : chaque devise présente dans les données doit en avoir un, sinon le test bloquant `fx_rate_present` échoue et nomme la devise.

## Règles fixes de `1.0.0`

Écrites dans `pack.yaml` (`fixed_rules`) et affichées sous les paramètres, pour qu'aucune règle ne soit implicite :

- les montants sont hors taxes ;
- les frais ponctuels (mise en route, services) ne sont pas du MRR ;
- un abonnement résilié compte jusqu'à la fin de la période payée ;
- l'usage facturé au réel n'est pas compté ;
- un avoir n'est pas du MRR.

## Paramètres de `1.1.0`

| Paramètre    | Défaut               | Autre option            |
| ------------ | -------------------- | ----------------------- |
| `churn_date` | `end_of_paid_period` | `cancel_request_date`   |
| `usage`      | `exclude`            | `average_last_3_months` |

## Définition de la recette

```json
{
	"annual_normalization": "divide_by_12",
	"discount": "deduct_while_active",
	"trial": "exclude_until_paid",
	"paused": "exclude",
	"unpaid": "include_until_cancel",
	"currency_conversion": { "method": "fixed_rates", "rates": { "USD": "0.92" } }
}
```

Avec cette définition et la liaison de la recette, `mrr` égale `expected_mrr.json` chaque mois.

## Les choix du CFO

Le tableur du CFO de la recette (`cfo.mrr_by_month`) compte les essais, ignore les remises et les devises, compte l'annuel en entier le mois de facture et compte les pauses. En paramètres :

```json
{
	"annual_normalization": "full_in_billing_month",
	"discount": "ignore",
	"trial": "include_at_planned_price",
	"paused": "include",
	"unpaid": "include_until_cancel",
	"currency_conversion": { "method": "fixed_rates", "rates": { "USD": "1" } }
}
```

Preuve visée : avec ces choix, le brouillon reproduit `cfo_sheet_mrr` mois par mois. C'est la démonstration du produit : les deux chiffres divergent à cause de choix nommés, pas d'une erreur.

**À trancher en R5** : la table `public.subscription_month` de la recette n'a pas de mois d'ancrage de facturation, alors que le tableur facture l'annuel le mois anniversaire de la création du compte. Proposition : ajouter au générateur une colonne `billing_month` (mois de création, de 1 à 12), liée à `billing_anchor_month`, sans toucher à l'oracle de référence. Sans elle, l'option `full_in_billing_month` reste grisée et le tableur ne peut pas être reproduit.

## Format dans `pack.yaml`

```yaml
parameters:
  trial:
    question: { en: Does a trial count?, fr: Un essai compte-t-il ? }
    default: exclude_until_paid
    options:
      exclude_until_paid:
        en: A trial counts 0 until the first paid period.
        fr: Un essai compte 0 jusqu'à la première période payée.
      include_at_planned_price:
        en: A trial counts at the price it will have once paid.
        fr: Un essai compte au prix qu'il aura une fois payé.
    vs_stripe:
      en: The Stripe dashboard counts a trial at 0, like the default.
      fr: Le tableau de bord Stripe compte un essai à 0, comme le défaut.
```
