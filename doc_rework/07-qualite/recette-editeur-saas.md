# Recette éditeur SaaS

Le juge principal. Un éditeur SaaS fictif, généré de façon déterministe, avec un MRR de référence calculé indépendamment de l'app. Reprise telle quelle de `recette/editeur-saas/` (`generate.py`, `expected_mrr.json`) ; seule la vérification est réécrite contre la nouvelle API.

## La base

Postgres isolé (port 5436), quatre schémas, 220 comptes sur 24 mois (novembre 2024 à octobre 2026), graine `20261103`.

| Schéma    | Contenu                                                                                                                                                                    | Sert à                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `public`  | Base applicative : `accounts`, `plans`, `subscriptions`, `subscription_month`… et trois tables de bruit (`orders_backup_2024`, `tmp_import_deals`, `stg_stripe__invoices`) | Méthode `table` du pack ; la détection doit ignorer le bruit |
| `stripe`  | `customer`, `subscription`, `subscription_item`, `price`, `coupon`, `invoice`…                                                                                             | Méthode `stripe` (R4)                                        |
| `hubspot` | `companies`, `contacts`, `deals`, `tickets`                                                                                                                                | v1.1                                                         |
| `cfo`     | `mrr_by_month`                                                                                                                                                             | Le tableur du CFO, l'autre chiffre                           |

Divergences voulues, comptées dans `expected_mrr.json` : 19 comptes sans identifiant Stripe, 14 absents de HubSpot, 20 avec un domaine HubSpot différent, 24 en USD, 50 avec remise, 70 essais, 69 annuels, 6 pauses, 29 résiliations.

## Les oracles

| Fichier                    | Contenu                                                                      | Tranche |
| -------------------------- | ---------------------------------------------------------------------------- | ------- |
| `expected_mrr.json`        | Par mois : `mrr_eur`, `paying_accounts`, `cfo_sheet_mrr` ; la règle en clair | Existe  |
| `expected_mrr_stripe.json` | Par mois : MRR calculé depuis les seuls objets Stripe émis                   | R4      |
| `expected_movements.json`  | Par mois : nouveau, réactivation, expansion, contraction, churn              | R10     |

Un oracle est calculé par le générateur, en Python, à partir de son propre modèle des comptes : jamais en relisant ce que l'app produit.

## `make recette`

1. Démarre les services, charge la base de la recette.
2. Ouvre un tenant et signe des jetons avec la clé de test de l'atelier.
3. Crée la connexion Postgres, découvre, choisit les streams proposés.
4. Charge ; vérifie que les colonnes sensibles des comptes sont hachées dans le Bronze.
5. Lit les propositions : `saas_revenue` arrive en tête avec la liaison de la recette ([liaison](../05-packs/revenus-saas/entrees-et-liaisons.md#liaison-de-la-recette)).
6. Active, complète la constante `annual_billed_months = 10` et le taux USD `0.92`, construit le brouillon.
7. Compare le brouillon à l'oracle, chaque mois ; signe.
8. Lit `mrr`, `arr`, `paying_accounts` en ligne, chaque mois : égaux à l'oracle au centime, `arr` = 12 × `mrr`.
9. Demande à l'assistant « What was MRR in March? » : la réponse cite `mrr@1` et le montant de mars 2026 (57 448,41 €).
10. Compile le PBIP : aucun montant, aucun secret dans l'archive.
11. Reconstruit avec la même définition : mêmes empreintes de tables de faits.
12. (R5) Brouillon avec les choix du CFO : égal à `cfo_sheet_mrr`.
13. Écrit un tableau mois par mois (attendu, obtenu, écart) et sort en erreur au premier écart.

Repères : 1 939,00 € et 12 clients payants en novembre 2024 ; 16 536,41 € en mars 2025 ; 63 696,59 € et 190 clients payants en octobre 2026.

## Règles

- Le générateur ne change qu'avec un ADR : changer la recette, c'est changer le juge.
- Une donnée ajoutée pour une tranche (Stripe en R4, ancrage de facturation en R5, mouvements en R10) ne modifie pas les colonnes existantes ni `expected_mrr.json`.
- `make recette` tourne aussi sur une base vide à chaque fois : aucun état d'une exécution précédente ne doit compter.
