# SereneDB

Sources : [serenedb.com](https://serenedb.com/), [docs.serenedb.com](https://docs.serenedb.com/), [github.com/serenedb/serenedb](https://github.com/serenedb/serenedb). Apache 2.0. Version 26.12.1 au moment de la veille. Spike local : SereneDB attache le Postgres plane en lecture seule. Le Gold publié reste Postgres.

## Ce qu’il fait

Recherche plein texte, vecteurs, hybride, SQL analytique. Exécution DuckDB + IResearch. Protocole Postgres, port 7890. Indexe Parquet, Iceberg, S3, ou attache un Postgres distant.

## Décision V2

Oui comme moteur de lecture du Gold signé, et surtout comme moteur RAG. Non comme catalogue plane, non comme remplacement d’Ossie ou de `query_metric`.

Ossie dit quoi lire. `query_metric` décide comment lire. SereneDB exécute.

## Options

| Option | Description                                     | Avis                                   |
| ------ | ----------------------------------------------- | -------------------------------------- |
| A      | Postgres Gold inchangé ; SereneDB seulement RAG | Le plus sûr maintenant                 |
| B      | SereneDB lit le Gold Postgres                   | Spike après Ossie                      |
| C      | SereneDB devient le Gold                        | Trop tôt : plpgsql, RLS, file, bascule |

## Limites

plpgsql absent. Pas une file OLTP. RLS absent ; isolation par schéma et rôle à prouver. Un nœud. Zero-ETL sur les sources client à refuser. Benchmarks surtout logs, pas la recette MRR.

## Ordre

1. Garder Postgres Gold et `query_metric`.
2. Implémenter Ossie.
3. Spike : charger le Gold recette, rejouer l’oracle.
4. Spike RAG quand une source documentaire existe.
5. Décider ensuite si le Gold publié migre.
