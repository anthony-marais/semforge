# Moteurs V2

Quatre jobs, quatre moteurs. Aucun ne remplace les autres.

| Moteur            | Job                            | Entrée                | Sortie                                   |
| ----------------- | ------------------------------ | --------------------- | ---------------------------------------- |
| Ontologie         | Proposer relations et domaines | Discover + Bronze     | Claims, packs candidats, brouillon Ossie |
| dbt               | Construire le médaillon        | Bronze, pack activé   | Silver, Gold                             |
| Ossie + signature | Définir et publier le contrat  | Gold, paramètres      | Modèle signé                             |
| `query_metric`    | Lire un chiffre cité           | Ossie signé, Gold     | Montant + citation                       |
| Lecture Gold      | Exécuter le SQL                | Gold publié           | Lignes pour `query_metric` et BI         |
| RAG               | Retrouver des documents        | Sources documentaires | Extraits cités                           |

## Place de chaque référence externe

| Référence            | Place                                                            | Hors place                        |
| -------------------- | ---------------------------------------------------------------- | --------------------------------- |
| NVIDIA Auto Ontology | Proposeur après connexion, avant activation                      | Moteur de réponse chiffrée        |
| OGDA                 | Concepts de construction : proposeur, vérificateur, export Ossie | Agent `ask` qui calcule           |
| nano-ontology        | Règles hors prompt, jeton, audit, migration revue                | Ontologie Gold / métriques        |
| open-ontologies      | Citations RAG, contradictions, blast radius                      | OWL/RDF comme Gold                |
| Cube                 | Vues, catalogue agent, politique dans la couche                  | Runtime sémantique à côté d’Ossie |
| wickd                | Référence d’atelier dbt                                          | Dépendance, MetricFlow, terminal  |
| SereneDB             | Lecture Gold et RAG, après Ossie                                 | Catalogue plane, zero-ETL sources |

## Gold

Postgres Gold reste le moteur de publication tant que `saas_revenue` et les premiers packs tiennent. SereneDB s’évalue ensuite comme moteur de lecture et de RAG. Le catalogue plane (connexions, runs, définitions, file) reste sur Postgres : plpgsql, `SKIP LOCKED`, OLTP.
