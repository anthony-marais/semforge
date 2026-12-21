# ADR 02 — Un seul chemin de données

Statut : proposé.

## Contexte

Le plane actuel porte plusieurs chemins pour la même chose : commit Iceberg du Bronze (coupé par défaut), Gold Iceberg à côté du Gold Postgres, Silver pandas à côté de dbt, événement `mdp.bronze.landed` en SQLite ou Kafka que seuls deux tests lisent, couture SeaTunnel, publication OpenMetadata. Chaque chemin a son code, ses tests, sa configuration. La revue de pile (`docs/02-architecture/revue-stack-data-plane.md`) notait déjà le risque d'une plateforme distribuée trop tôt.

## Décision

Un seul chemin :

1. **Bronze** : Parquet dans le bucket `lake`, un dossier par extraction, avec un manifeste.
2. **Construction** : dbt sur DuckDB, un fichier DuckDB jetable par run, lecture directe des Parquet du Bronze.
3. **Silver** : produit par le build, exporté en Parquet avec ses rejets pour l'audit ; jamais relu par un build suivant.
4. **Gold** : publié dans Postgres, schéma étoile, lu par `query_metric` et Power BI.

Retirés : Iceberg (Bronze, Gold, catalogue SQL, migration), Kafka et l'extra `[bus]`, la table d'événements SQLite, Silver pandas, la couture SeaTunnel, la publication OpenMetadata, les notebooks du produit.

## Conséquences

- Un seul format de table (Parquet), un seul moteur de transformation (dbt + DuckDB), un seul moteur de lecture (Postgres).
- Pas de voyage dans le temps sur le lac : l'historique est porté par les extractions datées du Bronze et par les lots Gold.
- Pas d'évolution de schéma gérée par un format de table : le manifeste de chaque extraction garde son schéma ; la liaison dit quelles colonnes le pack lit.
- Le catalogue est l'API du plane (`/v1/domains/{d}/lineage`, `/v1/metrics`), pas un service à part.

## Revoir quand

- Un tenant dépasse ~100 Go de Bronze ou un build dépasse 15 minutes : regarder un format de table (Iceberg) et l'incrémental.
- Un client exige de lire le lac avec son propre moteur : regarder Iceberg pour l'interopérabilité.
- Un client a déjà un catalogue (OpenMetadata, Marquez) : exporter le lignage OpenLineage, sans en faire une dépendance.
