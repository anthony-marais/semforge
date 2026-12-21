# Modèle Gold

Publié dans `g_<tenant>__saas_revenue` ([publication](../../03-data-plane/construction/publication-gold.md)). Schéma en étoile minimal : ce que les métriques et les rapports lisent, rien de plus.

## `1.0.0`

### `dim_month`

Un mois. Du premier mois présent dans les entrées au mois de `as_of`.

| Colonne     | Type    | Sens                       |
| ----------- | ------- | -------------------------- |
| `month`     | date    | Premier jour du mois (clé) |
| `month_end` | date    | Dernier jour du mois       |
| `quarter`   | text    | `2026-Q1`                  |
| `year`      | integer | 2026                       |

### `dim_account`

Un compte.

| Colonne            | Type | Sens                                                     |
| ------------------ | ---- | -------------------------------------------------------- |
| `account_id`       | text | Clé                                                      |
| `name`             | text | Nom (l'identifiant si l'entrée `account` n'est pas liée) |
| `plan`             | text | Plan actuel, ou `unknown`                                |
| `first_paid_month` | date | Premier mois avec un MRR > 0, ou nul                     |

### `fact_mrr_month`

Un compte, un mois. Clé `(account_id, month)`. Index sur `month`.

| Colonne         | Type          | Sens                                                                        |
| --------------- | ------------- | --------------------------------------------------------------------------- |
| `account_id`    | text          | Compte                                                                      |
| `month`         | date          | Mois                                                                        |
| `plan`          | text          | Plan du compte ce mois-là, ou `unknown`                                     |
| `currency`      | text          | Devise d'origine                                                            |
| `status_reason` | text          | `counted`, `trial`, `paused`, `unpaid`, `inactive`                          |
| `list_mrr_eur`  | numeric(20,8) | MRR avant exclusions (essai, pause, impayé), après annuel, remise et devise |
| `mrr_eur`       | numeric(20,8) | MRR signé du compte ce mois                                                 |
| `is_paying`     | boolean       | `mrr_eur > 0`                                                               |

`status_reason` et `list_mrr_eur` servent à expliquer un écart (« 14 comptes en essai, 2 310 € de MRR exclu »), pas à le calculer.

## `1.1.0`

| Table                  | Grain                     | Contenu                                                                                                                                                                                                            |
| ---------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fact_mrr_movement`    | Compte × mois × mouvement | `new`, `reactivation`, `expansion`, `contraction`, `churn`, le montant, `plan` et `account_name` recopiés pour la ventilation ; la somme signée des mouvements d'un mois égale la variation du MRR (test bloquant) |
| `fact_retention_month` | Compte × mois             | MRR du mois et MRR du même compte 12 mois plus tôt, pour NRR et GRR                                                                                                                                                |
| `dim_account` enrichie | Compte                    | Segment, pays, propriétaire (HubSpot), `match_status` (`matched`, `unmatched`)                                                                                                                                     |

Les règles de mouvement reprennent `revenue/mrr.py` (`_movement`) : 0 → positif = `new` (ou `reactivation` si le compte a déjà payé) ; hausse = `expansion` ; baisse en restant positif = `contraction` ; positif → 0 = `churn`.

## Ce qui n'est pas publié

- Les vues `staging` et `intermediate` : exportées en Silver dans le lac pour l'audit, pas dans le Gold.
- Les lignes rejetées : exportées avec leur règle ([lac](../../03-data-plane/stockage/lac.md)).
- `dim_plan` : le nom du plan suffit en v1 ; une table de plans versionnée reviendra avec les analyses par plan.
