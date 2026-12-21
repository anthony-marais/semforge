# Pack Revenus SaaS

Deux versions publiées : `1.0.0` (référence recette live) et `1.1.0` (brouillon tant qu’il n’est pas signé).

## 1.0.0

- Entrées : `subscription_month` (`table` et `stripe`), `account`, `plan`
- Six paramètres signés
- SQL dbt à la main
- Métriques `mrr`, `arr`, `paying_accounts`
- Rapport `signed_mrr`
- Fixtures et questions d’évaluation

## 1.1.0

- Entrée supplémentaire `crm_company` (HubSpot ou table)
- Métriques de mouvement, `nrr`, `grr`
- S’ouvre en brouillon. La recette live reste 1.0.0 tant qu’on ne signe pas.
- Mouvements et NRR n’apparaissent en lecture live qu’après signature.

## Règle de référence

Somme, au dernier jour du mois, des abonnements actifs : sièges × prix mensuel × (1 − remise) ; un annuel compte `annual_billed_months / 12` ; essai ou pause exclus par défaut ; USD × 0,92. Arrondi une fois au centime sur le total du mois.

Définition recette : divide_by_12, deduct_while_active, exclude_until_paid, paused exclude, unpaid include_until_cancel, USD 0.92, `annual_billed_months = 10`.

Choix CFO : full_in_billing_month, ignore discount, include trial, include paused, USD 1. Colonne `billing_month` (1–12, mois de création) ajoutée au générateur sans toucher l’oracle de référence.

Repères : 1 939,00 € nov. 2024 ; **16 536,41 €** mars 2025 ; **57 448,41 €** mars 2026 ; 63 696,59 € oct. 2026.
