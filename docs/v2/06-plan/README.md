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
| 16   | Ontologie de domaine                                           | Connaissance puis mapping, juste après Sources      | Setup · Ontology montre `ontology.yaml` et le mapping     |

## Chantier ultérieur, décision écrite

| Rang | Chantier                       | Pourquoi plus tard                                 | Preuve                                                                       |
| ---- | ------------------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------- |
| 17   | Versioning Git des définitions | Après signature, atelier et multi-domaines stables | Tag `{domain}/v{n}` = même `content_hash` ; le live ne suit pas un merge Git |

Détail : [versioning Git](../03-couches/versioning-git.md). Décision : [ADR V2-12](../02-architecture/decisions/adr-v2-12-versioning-git.md).

## Proposition suivante, pas encore décidée

Clarification du 28 décembre 2026 : distinguer conception de la connaissance et intégration. Détail et preuves proposées : [schéma technique et méthodologique](../../schema-architecture.md).

| Rang | Chantier                                          | Preuve visée                                                                                         |
| ---- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 18   | Docs : deux temporalités                          | Livré le 28 décembre 2026 : conception et mapping séparés                                            |
| 19   | Ontology Engine                                   | Livré : ontologie invalide refusée ; domaine, version et hash identifiables                          |
| 20   | Blast radius d’ontologie                          | Livré : Check liste les objets touchés ; live inchangé                                               |
| 21   | Mapping Engine explicable                         | Livré : claim avec provenance et confiance ; rien n’est activé seul                                  |
| 22   | `same` / `narrower` / `unresolved` sur le mapping | Livré : correspondance visible ; société CRM ≠ compte ; rien n’est fusionné                          |
| 22b  | Domain Discovery depuis la source                 | Livré : packs connus et domaines candidats depuis Discover ; Bronze ensuite ; rien n’est activé seul |
| 23   | Modèle canonique nommé                            | Livré : ontologie → mapping → `dim_account` → Ossie ; rien n’est publié                              |
| 24   | Glossaire transversal                             | Correspondance sans fusion de domaines                                                               |
| 25   | Semantic Generation assistée                      | Brouillon Ossie sans montant ; règles signées                                                        |

Ces rangs n’entrent dans le plan livrable qu’après décision écrite. Le rang 17 Git reste ultérieur.

## Hors de ce plan tant qu’une décision n’est pas écrite

Migration du Gold hors Postgres. Cluster SereneDB. Intégration binaire d’un projet de veille. Second pack publié en production client. Facturation Semforge. SQL libre lecteur.

## Phrase

Semforge accueille une organisation, connecte ses sources, lit l’ontologie de domaine, mappe les concepts, construit un médaillon, et publie des modèles sémantiques Ossie signés. Les outils de reporting et les LLM lisent ces modèles. Un chiffre cité reste un chiffre signé.
