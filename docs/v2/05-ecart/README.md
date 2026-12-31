# Écart V2

Couverture du dépôt après les tranches T1–T9 et la suite T10–T13. 27 décembre 2026.

| Brique cible                      | Dans le dépôt                                                                                        | Écart restant                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Auth, org, tenant, deux plans     | Présent                                                                                              | Réutilisable                                          |
| Contrat connecteur à 4 opérations | Présent                                                                                              | Catalogue ouvert par familles                         |
| Maximum de sources                | postgres, mysql, sqlserver, stripe, hubspot, csv, excel, parquet, s3, documents, jdbc, rest          | BigQuery, Snowflake, Salesforce, Oracle plus tard     |
| Ontologie de domaine              | Modèle tenant compilé à la rétention, glossaire, Setup · Ontology juste après Sources                | Édition libre hors brouillon retenu                   |
| Domain Discovery                  | Découpage métier depuis PK/FK, clés hub exclues, LLM local de nommage en brouillon, retouche humaine | Formules métier Ossie toujours relues avant signature |
| Mapping inter-sources             | Même écran Ontology : claims, packs candidats, brouillon Ossie                                       | Pas d’activation automatique                          |
| Proposition de packs              | Packs livrés retirés du produit                                                                      | Modèle tenant seul juge                               |
| Activation d’un domaine           | Rétention d’un candidat, modèle tenant hashé                                                         | Lectures et rapports suivent le domaine signé         |
| Médaillon dbt                     | Bronze, Silver, Gold ; dbt seul calculateur                                                          | —                                                     |
| Ossie Gold                        | Modèle tenant compilé, `query_metric`, hash, PBIP                                                    | —                                                     |
| Signature                         | Refresh et planning ne publient pas le live sans signature                                           | —                                                     |
| Atelier dbt                       | DAG, statut, impact, preview, historique                                                             | Assistant d’atelier hors suite                        |
| LLM sur métriques signées         | Catalogue Ossie, `query_metric`, citation                                                            | Mode règles en repli si `ASSISTANT_MODEL_URL` absent  |
| RAG                               | Documents, extraits cités, hors montants                                                             | —                                                     |
| Reporting BI                      | PDF, PBIP compilé depuis Ossie, rôle `g_<tenant>_bi` live                                            | Power BI Desktop hors Linux                           |
| Moteur de lecture Gold            | Postgres ; spike SereneDB rejoue l’oracle                                                            | Produit SereneDB après ADR                            |
| Versioning Git des définitions    | Absent. Versions internes : brouillon, hash, signature, rollback d’un cran                           | Chantier 17, ADR V2-12. Construction ultérieure       |

## Invariants tenus

Deux plans, tenant, Bronze, modèle tenant, signature, `query_metric`, citation, rôles. L’ontologie propose depuis les sources. L’humain retient. La signature publie. Aucun pack livré n’est la porte.

## Hors suite immédiate

Migration Gold hors Postgres. Cluster SereneDB. Intégration binaire d’un projet de veille. Facturation Semforge. SQL libre lecteur. Versioning Git des définitions : décidé, construction ultérieure.
