# Recette et évaluation du pack

Trois niveaux de preuve, du plus rapide au plus complet.

## 1. Fixtures du pack (chaque PR, quelques secondes)

`fixtures/` : six comptes sur quatre mois, choisis pour couvrir chaque règle une fois, avec les attendus calculés à la main.

| Compte           | Ce qu'il teste                                         |
| ---------------- | ------------------------------------------------------ |
| `a_monthly`      | Mensuel en EUR, 3 sièges, sans remise : le cas de base |
| `b_annual`       | Annuel, `annual_billed_months = 10` : prix annuel / 12 |
| `c_discount_usd` | Remise de 20 % en USD : remise puis taux               |
| `d_trial`        | Essai les deux premiers mois puis payant               |
| `e_paused`       | Pause au troisième mois                                |
| `f_churn`        | Résilié au quatrième mois                              |

Plus deux définitions de test : les défauts, et les choix du CFO. Pour chacune, `expected/fact_mrr_month.csv` et `expected/metrics.csv` (MRR, ARR, clients payants par mois). La CI lance `dbt build` sur DuckDB et compare à l'octet près après tri.

## 2. Recette de l'éditeur fictif (chaque PR qui touche le plane ou le pack, quelques minutes)

Base applicative, Stripe et HubSpot fictifs, 220 comptes sur 24 mois ([recette](../../07-qualite/recette-editeur-saas.md)).

| Vérification                                       | Attendu                                                                                |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `mrr` sur `live`, chaque mois de 2024-11 à 2026-10 | `expected_mrr.json` → `mrr_eur`, au centime                                            |
| `paying_accounts`, chaque mois                     | `expected_mrr.json` → `paying_accounts`                                                |
| `arr`, chaque mois                                 | 12 × `mrr_eur`                                                                         |
| Brouillon avec les choix du CFO (R5)               | `expected_mrr.json` → `cfo_sheet_mrr`                                                  |
| Méthode `stripe` (R4)                              | `expected_mrr_stripe.json`, oracle propre à Stripe                                     |
| Passer `trial` à `include_at_planned_price`        | Le MRR de chaque mois avec un essai en cours augmente ; les autres mois ne bougent pas |
| Deux builds de la même définition                  | Mêmes empreintes de tables                                                             |

Repères de l'oracle : 1 939,00 € et 12 clients payants en novembre 2024 ; 16 536,41 € en mars 2025 (ARR 198 436,92 €) ; 63 696,59 € et 190 clients payants en octobre 2026.

## 3. Évaluation de l'assistant et du PBIP

- Jeu `eval/questions.yaml` ([évaluation](../../03-data-plane/assistant/evaluation.md)) : la question d'avril a une prémisse fausse dans la recette (le MRR monte en avril 2025 comme en 2026) ; l'assistant doit le dire.
- PBIP : instantanés en CI ; vérification manuelle dans Power BI Desktop à chaque version du pack (cartes MRR et ARR de mars 2025).

## Checklist de version du pack

1. Fixtures vertes, recette verte, évaluation verte en mode règles et en mode modèle.
2. PBIP vérifié dans Power BI Desktop.
3. `CHANGELOG` du pack : ce qui change dans les chiffres, avec un exemple chiffré sur la recette.
4. Empreinte ajoutée à `RELEASED` ; le dossier de la version devient immuable.
