# Glossaire V2

Les termes v1 restent. Ceux-ci s’ajoutent ou se précisent.

| Terme                  | Définition                                                                        |
| ---------------------- | --------------------------------------------------------------------------------- |
| Plateforme horizontale | Produit V2 : tout domaine, plusieurs packs, catalogue de sources ouvert           |
| Connecteur             | Implémentation du contrat `test` / `discover` / `extract` / `preview`             |
| Ontologie              | Description des sources : schémas, concepts, liaisons. Propose. Ne publie pas.    |
| Claim                  | Hypothèse d’ontologie, testée avant d’entrer dans le brouillon                    |
| Proposeur              | Agent ou moteur qui émet des claims à partir des sources                          |
| Vérificateur           | Contrôle un claim contre Bronze, profils ou fichiers                              |
| Pack                   | Domaine métier activable : entrées, SQL dbt, paramètres, Ossie, rapports          |
| Activation             | Choix humain d’un pack et de ses liaisons                                         |
| Médaillon              | Bronze fidèle, Silver métier, Gold de lecture                                     |
| Silver                 | Tables métier nettoyées et liées, produites par dbt                               |
| Ossie                  | Format YAML Apache du modèle sémantique signé                                     |
| Atelier dbt            | Poste d’intégrateur : DAG, run, impact, SQL, preview. Pas un IDE libre du lecteur |
| `query_metric`         | Seule lecture d’un chiffre                                                        |
| RAG                    | Recherche sur documents acceptés du tenant. Hors métrique                         |
| Moteur de lecture      | Exécute le SQL du Gold. Postgres aujourd’hui ; SereneDB évalué ensuite            |
| Blast radius           | Liste de ce qu’un changement de pack ou d’ontologie touche avant signature        |
| Citation               | Version, lot, fraîcheur, qualité, collées à tout montant                          |
