# Écart V2

Couverture du dépôt après les tranches T1–T9 et la suite T10–T13. 27 décembre 2026.

| Brique cible                      | Dans le dépôt                                                                               | Écart restant                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Auth, org, tenant, deux plans     | Présent                                                                                     | Réutilisable                                         |
| Contrat connecteur à 4 opérations | Présent                                                                                     | Catalogue ouvert par familles                        |
| Maximum de sources                | postgres, mysql, sqlserver, stripe, hubspot, csv, excel, parquet, s3, documents, jdbc, rest | BigQuery, Snowflake, Salesforce, Oracle plus tard    |
| Ontologie inter-sources           | Étape Setup avec graphe, claims, packs candidats, brouillon Ossie                           | Pas d’activation automatique                         |
| Proposition de packs              | `saas_revenue` et `ops_health`                                                              | Second pack métier réel en production client         |
| Activation d’un domaine           | Multi-packs                                                                                 | Lectures et rapports suivent le domaine signé        |
| Médaillon dbt                     | Bronze, Silver, Gold ; dbt seul calculateur                                                 | —                                                    |
| Ossie Gold                        | Fichiers pack, `query_metric`, hash, PBIP                                                   | —                                                    |
| Signature                         | Refresh et planning ne publient pas le live sans signature                                  | —                                                    |
| Atelier dbt                       | DAG, statut, impact, preview, historique                                                    | Assistant d’atelier hors suite                       |
| LLM sur métriques signées         | Catalogue Ossie, `query_metric`, citation                                                   | Mode règles en repli si `ASSISTANT_MODEL_URL` absent |
| RAG                               | Documents, extraits cités, hors montants                                                    | —                                                    |
| Reporting BI                      | PDF, PBIP compilé depuis Ossie, rôle `g_<tenant>_bi` live                                   | Power BI Desktop hors Linux                          |
| Moteur de lecture Gold            | Postgres ; spike SereneDB rejoue l’oracle                                                   | Produit SereneDB après ADR                           |

## Invariants tenus

Deux plans, tenant, Bronze, pack, signature, `query_metric`, citation, rôles, oracle `saas_revenue`. L’ontologie propose. L’humain active. La signature publie. `saas_revenue` reste le pack de preuve.

## Hors suite immédiate

Migration Gold hors Postgres. Cluster SereneDB. Intégration binaire d’un projet de veille. Facturation Semforge. SQL libre lecteur.
