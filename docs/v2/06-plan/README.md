# Plan V2

Un chantier à la fois, fermé par une preuve. Les rangs 0 à 9 sont livrés.

| Rang | Chantier                                                       | Pourquoi d’abord                                    | Preuve                                                    |
| ---- | -------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------- |
| 0    | Ce dossier `docs/v2/`                                          | Mémoire du cadrage                                  | Lisible sans le chat                                      |
| 1    | Empêcher planning et refresh de publier le live sans signature | Rétablit « signer publie »                          | Refresh ne change pas le live                             |
| 2    | Ossie dans `saas_revenue`, lu par `query_metric`               | Contrat sémantique avant le LLM                     | Recette lit Ossie, oracle inchangé                        |
| 3    | dbt seul calculateur, Silver inclus                            | Gold et Ossie sortent du pack                       | dbt = oracle, plus de repli Python                        |
| 4    | Atelier dbt vivant                                             | L’intégrateur voit et relance le brouillon          | DAG live, impact, preview, sans publier                   |
| 5    | Ouvrir le catalogue par familles                               | L’ontologie a besoin de sources réelles             | Nouveau connecteur : 4 opérations                         |
| 6    | Proposeur d’ontologie                                          | Après discover multi-sources                        | Claims + packs proposés, rien d’activé seul               |
| 7    | LLM outillé sur Ossie signé                                    | Après citation et signature                         | Réponse citée = `query_metric`                            |
| 8    | RAG documentaire                                               | Quand un connecteur non tabulaire existe            | Extrait cité, aucun montant                               |
| 9    | Spike SereneDB                                                 | Après Ossie                                         | Oracle rejoué en lecture Gold                             |
| 10   | Lectures multi-domaines                                        | Rapports et `query_metric` suivent le domaine signé | `ops_health` lit `event_count` cité ; erase vide le Gold  |
| 11   | Reporting BI sur Ossie                                         | Power BI lit le modèle signé                        | PBIP sans montant ; rôle BI refuse le brouillon           |
| 12   | Docs et marketing                                              | Le discours suit le dépôt                           | Plus de plafond « quatre connecteurs » / « un seul pack » |
| 13   | CI plane                                                       | Les tests d’attaque tournent avec le plane          | unit + attack verts                                       |
| 14   | Catalogue par familles                                         | SQL Server, Excel, Parquet, S3, JDBC, REST          | Tuile = implémentation ; extract Bronze ; oracle inchangé |
| 15   | Ontologie visuelle                                             | Graphe, candidats, activation humaine               | Recette propose `saas_revenue` ; rien n’est publié        |

## Hors de ce plan tant qu’une décision n’est pas écrite

Migration du Gold hors Postgres. Cluster SereneDB. Intégration binaire d’un projet de veille. Second pack publié en production client. Facturation Semforge. SQL libre lecteur.

## Phrase

Semforge accueille une organisation, connecte ses sources, propose les domaines métier que ces sources permettent, construit un médaillon, et publie des modèles sémantiques Ossie signés. Les outils de reporting et les LLM lisent ces modèles. Un chiffre cité reste un chiffre signé.
