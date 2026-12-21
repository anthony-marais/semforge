# Pack Revenus SaaS (`saas_revenue`)

Un seul MRR signé. Le pack calcule le MRR de fin de mois de chaque compte selon des choix écrits ; le sponsor signe ces choix ; chaque lecture cite la version signée. Reprend `docs/03-data-products/pack-revenus-saas.md` et `data-plane/domains/saas_revenue/` (version `0.2.0`), en déplaçant la règle de `revenue/mrr.py` dans le SQL du pack.

## En une vue

```mermaid
flowchart LR
  A[subscription_month<br/>méthode table<br/>base applicative] --> S[stg_subscription_month]
  B[Stripe<br/>méthode stripe] --> S
  AC[account] --> DA[dim_account]
  PL[plan] --> DA
  S --> R[int_mrr_rated<br/>paramètres signés]
  R --> F[fact_mrr_month]
  DA --> F
  F --> M[mrr · arr · paying_accounts]
  M --> RP[Rapport signed_mrr]
```

## Versions

| Version | Tranche  | Contenu                                                                                                                                                                                               |
| ------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1.0.0` | R3 à R5  | Entrées `subscription_month` (méthodes `table` et `stripe`), `account`, `plan` ; 6 paramètres ; `dim_month`, `dim_account`, `fact_mrr_month` ; `mrr`, `arr`, `paying_accounts` ; rapport `signed_mrr` |
| `1.1.0` | R9 à R12 | Entrées `crm_company` (HubSpot), `account_match`, `fx_rate` ; mouvements, churn logo, NRR, GRR ; rapport `board_monthly` ; 2 paramètres de plus                                                       |

## Pages

| Page                                              | Contenu                                                          |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| [Entrées et liaisons](entrees-et-liaisons.md)     | Colonnes canoniques, méthodes, constantes, liaison de la recette |
| [Calcul du MRR](calcul-du-mrr.md)                 | La règle, pas à pas, pour chaque méthode                         |
| [Choix signés](choix-signes.md)                   | Les paramètres, leurs options, les règles fixes                  |
| [Modèle Gold](modele-gold.md)                     | Tables, colonnes, grains                                         |
| [Métriques et tests](metriques-et-tests.md)       | Ossie, tests bloquants et avertissements                         |
| [Rapports](rapports.md)                           | `signed_mrr`, `board_monthly`                                    |
| [Recette et évaluation](recette-et-evaluation.md) | Fixtures, oracles, preuves                                       |

## Hors pack

| Sujet                              | Raison                                                       |
| ---------------------------------- | ------------------------------------------------------------ |
| CAC, LTV, prévision de MRR         | Une autre source ou une hypothèse, pas une définition signée |
| Reconnaissance du revenu (IFRS 15) | Pack Finance                                                 |
| Montant d'un deal CRM comme MRR    | Un contrat signé n'est pas un revenu récurrent facturé       |
