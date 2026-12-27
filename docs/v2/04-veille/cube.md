# Cube

Source : [github.com/cube-js/cube](https://github.com/cube-js/cube). Cube Core : backend Apache 2.0, client MIT. ~21 798 étoiles. Docs : [docs.cube.dev](https://docs.cube.dev).

## Ce qu’il fait

Couche sémantique : cubes, vues, mesures, dimensions, jointures, politiques d’accès, pré-agrégations. APIs SQL Postgres, REST, GraphQL, MCP. Semantic SQL avec `MEASURE`. `/v1/meta` décrit le modèle aux agents. Cube commercial ajoute chat, RBAC, multi-tenant.

Un agent qui écrit du SQL entrepôt redéfinit la métrique. Un agent qui passe par la couche utilise la définition gouvernée.

## Décision V2

Concurrent le plus sérieux d’Ossie + `query_metric`. Reprendre les idées. Ne pas adopter le runtime : second contrat, langage Cube, pré-agrégations qui doublonnent le Gold, interrogation possible des sources en place.

## À reprendre

Métriques définies une fois. Vues curatées. Politique dans la couche. Catalogue agent. Même porte pour UI, reporting, LLM.

## À laisser

Cube comme moteur Gold. Zero-ETL. Dev mode sans auth. Pré-agrégations Cube Store à la place de la bascule Gold.
