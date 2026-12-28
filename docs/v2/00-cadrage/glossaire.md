# Glossaire V2

Les termes v1 restent. Ceux-ci s’ajoutent ou se précisent.

| Terme                     | Définition                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Plateforme horizontale    | Produit V2 : tout domaine, plusieurs packs, catalogue de sources ouvert                                           |
| Connecteur                | Implémentation du contrat `test` / `discover` / `extract` / `preview`                                             |
| Ontologie                 | Modèle de connaissance d’un domaine : concepts, relations, règles, glossaire. Indépendant des sources.            |
| Domain Discovery          | Proposition, depuis le catalogue `discover`, des domaines candidats. Un humain retient. Ne publie pas.            |
| Mapping                   | Rapprochement des concepts métier et des streams physiques. Propose. Ne publie pas.                               |
| Claim                     | Hypothèse de mapping, testée avant d’entrer dans le brouillon                                                     |
| Proposeur                 | Mapping Engine : claims à partir des sources, contre l’ontologie de domaine                                       |
| Canonical Knowledge Model | Ontologie de référence d’un domaine, avant Data Engineering                                                       |
| Bounded context           | Frontière d’un domaine. Un pack active un contexte.                                                               |
| Vérificateur              | Contrôle un claim contre Bronze, profils ou fichiers                                                              |
| Pack                      | Exemple de forme livré : entrées, SQL dbt, paramètres, Ossie, rapports. Plus la porte d’activation.               |
| Activation                | Rétention humaine d’un domaine candidat. Le plane compile le modèle tenant.                                       |
| Médaillon                 | Bronze fidèle, Silver métier, Gold de lecture                                                                     |
| Silver                    | Tables métier nettoyées et liées, produites par dbt                                                               |
| Ossie                     | Format YAML Apache du modèle sémantique signé                                                                     |
| Atelier dbt               | Poste d’intégrateur : DAG, run, impact, SQL, preview. Pas un IDE libre du lecteur                                 |
| `query_metric`            | Seule lecture d’un chiffre                                                                                        |
| RAG                       | Recherche sur documents acceptés du tenant. Hors métrique                                                         |
| Moteur de lecture         | Exécute le SQL du Gold. Postgres aujourd’hui ; SereneDB évalué ensuite                                            |
| Blast radius              | Liste de ce qu’un changement de pack ou d’ontologie touche avant signature                                        |
| Citation                  | Version, lot, fraîcheur, qualité, collées à tout montant                                                          |
| Versioning Git            | Mémoire des définitions dans le dépôt de l’organisation. Ne publie pas le Gold.                                   |
| Provider Git              | GitHub, Git HTTPS générique, puis GitLab, Azure DevOps, Bitbucket. Contrat `test` / `discover` / `pull` / `push`. |
