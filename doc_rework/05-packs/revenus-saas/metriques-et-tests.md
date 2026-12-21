# Métriques et tests

## Métriques de `1.0.0`

`metrics/saas_revenue.ossie.yaml` (extrait) :

```yaml
version: 1.0.0 # version du pack ; la version citée vient de la définition signée (mrr@3)
name: saas_revenue
description: >
  Signed MRR at month end, one row per account and month, already in EUR.
  Read it by month. A sum across months is not a stock of MRR.
ai_context:
  instructions: >
    Use for the signed MRR, one month at a time. Never compute a figure outside query_metric.

datasets:
  - name: fact
    source: fact_mrr_month
    primary_key: [account_id, month]
    fields:
      - name: account_id
        expression:
          { dialects: [{ dialect: ANSI_SQL, expression: account_id }] }
      - name: month
        expression: { dialects: [{ dialect: ANSI_SQL, expression: month }] }
      - name: plan
        expression: { dialects: [{ dialect: ANSI_SQL, expression: plan }] }
      - name: currency
        expression: { dialects: [{ dialect: ANSI_SQL, expression: currency }] }
      - name: mrr_eur
        datatype: Decimal
        expression: { dialects: [{ dialect: ANSI_SQL, expression: mrr_eur }] }
  - name: month
    source: dim_month
    primary_key: [month]
    fields:
      - name: month
        expression: { dialects: [{ dialect: ANSI_SQL, expression: month }] }
      - name: quarter
        expression: { dialects: [{ dialect: ANSI_SQL, expression: quarter }] }
      - name: year
        expression: { dialects: [{ dialect: ANSI_SQL, expression: year }] }
  - name: account
    source: dim_account
    primary_key: [account_id]
    fields:
      - name: account_id
        expression:
          { dialects: [{ dialect: ANSI_SQL, expression: account_id }] }
      - name: name
        expression: { dialects: [{ dialect: ANSI_SQL, expression: name }] }

relationships:
  - {
      name: fact_month,
      from: fact,
      to: month,
      from_columns: [month],
      to_columns: [month],
    }
  - {
      name: fact_account,
      from: fact,
      to: account,
      from_columns: [account_id],
      to_columns: [account_id],
    }

metrics:
  - name: mrr
    description: Signed MRR for the month, in EUR.
    datatype: Decimal
    expression:
      dialects:
        - dialect: ANSI_SQL
          expression: "COALESCE(SUM(fact.mrr_eur), 0)"
    ai_context:
      synonyms: ["mrr", "monthly recurring revenue", "revenu récurrent mensuel"]
    custom_extensions:
      - vendor_name: Semforge
        data: '{"format":"currency","currency":"EUR","unit":"EUR","time_dimension":"fact.month","time_aggregation":"last","dimensions":["plan","currency"]}'
  - name: arr
    description: Twelve times the month's signed MRR.
    datatype: Decimal
    expression:
      dialects:
        - dialect: ANSI_SQL
          expression: "ROUND(COALESCE(SUM(fact.mrr_eur), 0), 2) * 12"
    ai_context:
      synonyms: ["arr", "annual recurring revenue"]
    custom_extensions:
      - vendor_name: Semforge
        data: '{"format":"currency","currency":"EUR","unit":"EUR","time_dimension":"fact.month","time_aggregation":"last","dimensions":["plan","currency"]}'
  - name: paying_accounts
    description: Accounts with an MRR above zero at month end.
    datatype: Integer
    expression:
      dialects:
        - dialect: ANSI_SQL
          expression: "COUNT(DISTINCT CASE WHEN fact.mrr_eur > 0 THEN fact.account_id END)"
    ai_context:
      synonyms: ["paying accounts", "paying customers", "clients payants"]
    custom_extensions:
      - vendor_name: Semforge
        data: '{"format":"integer","unit":"accounts","time_dimension":"fact.month","time_aggregation":"last","dimensions":["plan","currency"]}'
```

Le moteur arrondit une fois la valeur rendue (au centime pour une monnaie). L'ARR arrondit d'abord le MRR au centime dans son expression, puis multiplie par 12, comme `arr_eur` aujourd'hui : l'ARR cité est toujours exactement 12 fois le MRR cité.

## Métriques de `1.1.0`

| Métrique          | Définition                                                              | Agrégation dans le temps |
| ----------------- | ----------------------------------------------------------------------- | ------------------------ |
| `mrr_new`         | MRR des comptes passés de 0 à positif, jamais payants avant             | `sum`                    |
| `mrr_expansion`   | Hausse du MRR des comptes qui restaient payants                         | `sum`                    |
| `mrr_contraction` | Baisse du MRR des comptes qui restent payants                           | `sum`                    |
| `mrr_churn`       | MRR des comptes passés à 0                                              | `sum`                    |
| `logo_churn_rate` | Comptes perdus du mois / comptes payants du mois précédent              | `last`                   |
| `nrr`             | MRR d'aujourd'hui des comptes payants il y a 12 mois / leur MRR d'alors | `last`                   |
| `grr`             | Comme `nrr`, sans l'expansion, plafonné à 100 %                         | `last`                   |

Les métriques de mouvement déclarent aussi la dimension `account_name`, recopiée de `dim_account` dans `fact_mrr_movement`, pour les classements du rapport du conseil.

**À trancher en R10** : la réactivation (un ancien client qui revient) est-elle une métrique à part (`mrr_reactivation`, onze métriques) ou comptée dans `mrr_new` ? Le fait garde la distinction dans les deux cas.

## Tests dbt

| Test                                                                | Sur                             | Sévérité      |
| ------------------------------------------------------------------- | ------------------------------- | ------------- |
| `unique_combination(account_id, month)`                             | `fact_mrr_month`                | bloquant      |
| `not_null` sur les clés et `mrr_eur`                                | `fact_mrr_month`, `dim_account` | bloquant      |
| `non_negative(mrr_eur)`                                             | `fact_mrr_month`                | bloquant      |
| `accepted_values(status_reason)`                                    | `fact_mrr_month`                | bloquant      |
| `fx_rate_present` : chaque devise a un taux                         | `int_mrr_rated`                 | bloquant      |
| `paying_matches_mrr` : `is_paying = (mrr_eur > 0)`                  | `fact_mrr_month`                | bloquant      |
| `month_continuity` : aucun trou dans `dim_month`                    | `dim_month`                     | bloquant      |
| `rejects_below(0.01)` : moins de 1 % de lignes écartées             | entrée `subscription_month`     | bloquant      |
| `rejects_below(0.001)`                                              | entrée `subscription_month`     | avertissement |
| `mrr_jump` : variation totale d'un mois sur l'autre au-delà de 30 % | `fact_mrr_month`                | avertissement |
| `unknown_plan_share` : plus de 5 % du MRR sur un plan `unknown`     | `fact_mrr_month`                | avertissement |
| `balanced_movements` (`1.1.0`)                                      | `fact_mrr_movement`             | bloquant      |

Sur la recette, `mrr_jump` lève un avertissement certains mois de la première année (le MRR part de 1 939 €) : c'est attendu, et c'est ce que l'avertissement doit montrer sans bloquer.
