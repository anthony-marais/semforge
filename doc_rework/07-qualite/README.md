# 07 — Qualité

Ce qui prouve que la nouvelle app fait ce que l'ancienne faisait, sans ses détours. Trois juges, portés en premier dans le nouveau dépôt (R0) : la recette et son oracle, la suite d'attaque, la suite de contrat entre les deux plans.

## Niveaux

| Niveau                      | Ce qu'il prouve                                                    | Outil                                       | Quand                                                             | Durée visée        |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| Unitaires du plane          | Fonctions pures, compilation des métriques, droits, codes d'erreur | pytest, sans réseau                         | Chaque PR                                                         | < 1 min            |
| Unitaires de l'app          | Routeurs tRPC, formatage, règles de notification                   | Vitest, faux plane                          | Chaque PR                                                         | < 1 min            |
| Fixtures de pack            | Le SQL du pack donne les attendus écrits à la main                 | `dbt build` sur DuckDB                      | Chaque PR qui touche `packs/` ou `build/`                         | < 1 min            |
| Intégration du plane        | API, file, extraction, build et publication sur de vrais services  | pytest, Postgres et SeaweedFS en conteneurs | Chaque PR qui touche le plane                                     | < 5 min            |
| Contrat                     | Le faux plane et le vrai plane répondent pareil                    | Vitest, `tests/contract/`                   | Chaque PR                                                         | < 5 min            |
| Suite d'attaque             | Isolation, jeton, injection, secrets                               | pytest                                      | Chaque PR qui touche le plane                                     | < 2 min            |
| Recette                     | De la base vide au MRR signé cité, égal à l'oracle                 | `make recette`                              | Chaque PR qui touche le plane ou un pack ; chaque nuit            | < 10 min           |
| Parcours dans le navigateur | Le parcours nominal à l'écran                                      | Playwright                                  | Chaque nuit ; avant une release                                   | < 15 min           |
| Évaluation de l'assistant   | Intentions et citations justes                                     | `make eval-assistant`                       | Mode règles : chaque PR ; mode modèle : chaque nuit, sans bloquer | < 2 min / < 10 min |
| Manuel                      | Le PBIP s'ouvre dans Power BI Desktop                              | Checklist                                   | Chaque version de pack                                            | 15 min             |

## Pages

| Page                                            | Contenu                                                   |
| ----------------------------------------------- | --------------------------------------------------------- |
| [Stratégie de tests](strategie-de-tests.md)     | Règles d'écriture, emplacement, ce qui doit avoir un test |
| [Recette éditeur SaaS](recette-editeur-saas.md) | La base fictive, l'oracle, `make recette`                 |
| [Suite d'attaque](suite-d-attaque.md)           | Chaque attaque et sa réponse attendue                     |
| [CI](ci.md)                                     | Workflows, portes de fusion, durée                        |
