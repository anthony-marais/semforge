# NVIDIA Auto Ontology

Source : [github.com/NVIDIA/auto-ontology](https://github.com/NVIDIA/auto-ontology). Apache 2.0. Version 1.5.0. Analyse du clone local hors dépôt, 28 décembre 2026.

## Ce qu’il fait

Drafte une ontologie depuis schémas, métadonnées et historique de requêtes. Sert ce contexte à des agents. Premier cas : text-to-SQL. Un expert certifie termes, descriptions, attributs SQL. Export Apache Ossie YAML.

Pile propre : Next.js, FastAPI, Postgres pgvector, ingestion, MCP, LLM. Treize connecteurs. Requêtes live sur les sources.

## Pipeline Build, lu dans `auto_ontology/semantic/`

Le moteur utile n’est pas l’application. C’est la compilation sémantique.

| Étape           | Fichier                             | Entrée                                   | Sortie                                 |
| --------------- | ----------------------------------- | ---------------------------------------- | -------------------------------------- |
| Compiler        | `compile.py`                        | nom de base, résumé de domaine optionnel | termes, attributs, FK, embeddings      |
| Table par table | `pipeline.py`, `visit_enter.py`     | catalogue, échantillons SQL live         | un terme par table, colonnes décrites  |
| Nommer          | `term_extractor.py`                 | table, colonnes, LLM                     | Term + synonymes                       |
| Clés            | `fk_suggester.py`, `semantic_fk.py` | colonnes `*_id`, LLM, confirmation SQL   | jointures                              |
| Familles        | `term_families.py`                  | copies de schéma                         | groupes de tables                      |
| Domaine         | `domain.py`                         | fichier `.semantic_summaries/{db}.json`  | domaines, entités, règles déjà fournis |

`python -m auto_ontology.semantic` n’est pas une lib isolée. `compile.py` importe `dal`, `vdb.postgres`, les feature flags et l’embedder. Le Build suppose le catalogue NVIDIA, Postgres et des modèles.

NVIDIA nomme des **termes** depuis les tables. Semforge nomme un **domaine** : bounded context, pack, ontologie livrée, Ossie.

## Décision V2

Ne pas l’intégrer comme moteur de Semforge. Le chemin Answer génère et exécute du SQL, puis renvoie le résultat. Cela casse les invariants 3 et 4. Aucun fichier NVIDIA n’entre dans ce dépôt. Voir [ADR V2-07](../02-architecture/decisions/adr-v2-07-concepts-sans-dependance.md) et [ADR V2-17](../02-architecture/decisions/adr-v2-17-domain-discovery.md).

Place utile : référence du pipeline de découverte après Bronze, avant activation. Certification experte ≈ activation + signature. Ossie comme format commun.

## À reprendre

Profiler les streams. Nommer des concepts depuis tables et colonnes. Relier par identifiants, sans fusionner. Grouper les layouts. Draft puis revue humaine. Export Ossie.

Semforge recrée ces étapes dans `data-plane/src/data_plane/discovery.py`, sur Bronze, sans LLM, sans requête live.

## À laisser

Double pile. Interrogation live des sources. Agent qui calcule le chiffre. SQL libre du lecteur. Embeddings pgvector comme prérequis. Catalogue NVIDIA. Connecteurs NVIDIA. Attributs SQL comme métriques.
