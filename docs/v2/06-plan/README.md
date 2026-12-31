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

## Recadrage — plateforme agnostique, 30 décembre 2026

Les packs livrés sortent du produit. L’ontologie se propose depuis les sources. La lecture publiée couvre entités, records et métriques. La lignée relie la réponse à la source. Un chantier à la fois.

| Rang | Chantier                           | Preuve                                                                           |
| ---- | ---------------------------------- | -------------------------------------------------------------------------------- |
| 26   | Recadrage écrit                    | Promesse, invariants et ADR lisibles sans `saas_revenue`                         |
| 27   | Packs hors produit                 | Tenant sans pack : discover, retenir, construire, signer, lire                   |
| 28   | Ontology Engine depuis les sources | Types, propriétés, liens, mappings proposés ; humain retient ; rien n’est publié |
| 29   | Médaillon tenant enterprise        | Dimensions, faits, catalogue, sans pack. Signature publie. Refresh ne publie pas |
| 30   | Lignée de bout en bout             | Depuis une réponse publiée, remonter jusqu’à la source                           |
| 31   | Lecture du modèle publié           | Fiche, liens, total par dimension, d’où vient cette valeur — cités               |

## Domaines métier et mini DWH, 30 décembre 2026

Une grosse base unique porte plusieurs métiers. Chaque domaine retenu devient un mini entrepôt Gold. Décision : [ADR V2-24](../02-architecture/decisions/adr-v2-24-domain-discovery-metier.md).

| Rang | Chantier                         | Preuve                                                                             |
| ---- | -------------------------------- | ---------------------------------------------------------------------------------- |
| 32   | ADR Discovery métier             | Chaîne 400 tables → N domaines → mini DWH lisible sans le chat                     |
| 33   | Catalogue Discover avec clés     | `orders.customer_id → customers.id` visible ; aucune ligne copiée                  |
| 34   | Découpage, clés hub exclues      | Mini-ERP : au moins 4 candidats ; `customers` n’avale pas les métiers              |
| 35   | LLM local de nommage             | Mock renomme en `ventes` ; sans modèle, Discovery déterministe ; rien n’est activé |
| 36   | Humain scinde, fusionne, renomme | `ventes` retient orders, order_lines, products ; Support reste un autre candidat   |
| 37   | Gold étoile de domaine           | `fact_order`, `dim_customer`, `dim_product` ; aucune table `tickets`               |
| 38   | Ossie de domaine relu            | Check montre le brouillon ; `query_metric` refuse le brouillon lecteur             |
| 39   | Glossaire transversal            | Deux domaines signés, une correspondance, deux Gold distincts                      |
| 40   | Lecture multi-domaines explicite | Lecture sans domaine refusée ; `facturation` ne voit pas les métriques Ventes      |

Preuve finale rejouée : `make recette-erp` (Discover, Ventes puis Facturation, sans republier Ventes).

## Hors de ce plan tant qu’une décision n’est pas écrite

Migration du Gold hors Postgres. Cluster SereneDB. Intégration binaire d’un projet de veille. Fork Helix. Facturation Semforge. SQL libre lecteur.

## Phrase

Semforge connecte les sources d’une organisation, propose une ontologie depuis ces sources, construit un médaillon, publie un modèle, et répond à toute question dont la réponse est dans ce modèle publié, avec lignée et citation. Un chiffre cité reste un chiffre signé.
