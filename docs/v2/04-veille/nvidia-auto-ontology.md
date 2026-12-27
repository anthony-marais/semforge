# NVIDIA Auto Ontology

Source : [github.com/NVIDIA/auto-ontology](https://github.com/NVIDIA/auto-ontology). Apache 2.0. Version 1.5.0 au 22 décembre 2026.

## Ce qu’il fait

Drafte une ontologie depuis schémas, métadonnées et historique de requêtes. Sert ce contexte à des agents. Premier cas : text-to-SQL. Un expert certifie termes, descriptions, attributs SQL. Export Apache Ossie YAML.

Pile propre : Next.js, FastAPI, Postgres pgvector, ingestion, MCP, LLM. Treize connecteurs. Requêtes live sur les sources.

## Décision V2

Ne pas l’intégrer comme moteur de Semforge. Le chemin Answer génère et exécute du SQL, puis renvoie le résultat. Cela casse les invariants 3 et 4.

Place utile : référence de proposeur après connexion, avant activation. Certification experte ≈ activation + signature. Ossie comme format commun.

Le trou sémantique de Semforge est interne : Ossie prévu, jamais reconstruit. NVIDIA n’écrit ni les règles du pack ni la signature.

## À reprendre

Draft puis revue humaine. Export Ossie. Catalogue large de sources.

## À laisser

Double pile. Interrogation live des sources. Agent qui calcule le chiffre. SQL libre du lecteur.
