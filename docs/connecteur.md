# Contrat connecteur

Un connecteur Semforge expose quatre opérations. Le catalogue s’ouvre par familles : `postgres`, `mysql`, `sqlserver`, `stripe`, `hubspot`, `csv`, `excel`, `parquet`, `s3`, `documents`, `jdbc`, `rest`. Un connecteur entre seulement s’il tient `test`, `discover`, `extract`, `preview`.

L’écran Sources lit `GET /v1/connectors`. Il n’affiche que les connecteurs enregistrés dans `data-plane/src/data_plane/connectors.py`. Une tuile signifie une implémentation, pas un catalogue masqué.

## Catalogue

`GET /v1/connectors` renvoie, pour chaque source :

- `id`, `label`, `family`
- `config_schema` : champs non secrets
- `secret_fields` : champs à chiffrer
- `supports_append`

L’UI génère le formulaire depuis ce catalogue. Aucune valeur d’atelier n’est écrite dans le front.

## Opérations

| Opération  | Rôle                                     |
| ---------- | ---------------------------------------- |
| `test`     | Vérifie que la source répond             |
| `discover` | Liste les streams et leurs colonnes      |
| `extract`  | Lit un stream sélectionné vers Bronze    |
| `preview`  | Aperçu borné, colonnes sensibles hachées |

`discover` marque les tables de bruit (`backup`, `tmp_`, `stg_`) comme `excluded` et `suggested_selected: false`.

## Postgres

Champs : `host`, `port`, `database`, `user`, `sslmode`, `schemas`. Secret : `password`.

## MySQL

Champs : `host`, `port`, `database`, `user`. Secret : `password`.

## CSV

Upload puis `upload_id`, `filename`, `stream`.

## Stripe

Champs : `account_label`, `api_base`. Secret : `api_key`.

## HubSpot

Champs : `account_label`, `api_base`. Secret : `access_token`. Stream `companies`, entrée pack `crm_company`.

## Documents

Upload PDF ou texte. Alimente le RAG documentaire, jamais `query_metric`.

## SQL Server

Champs : `host`, `port`, `database`, `user`, `schemas`. Secret : `password`.

## Excel

Upload `.xlsx`. Chaque feuille devient un stream `excel.<feuille>`.

## Parquet

Upload `.parquet`. Stream par défaut `parquet.data`.

## S3

Champs : `endpoint`, `region`, `bucket`, `prefix`. Secrets : `access_key`, `secret_key`. Discover des objets CSV, Excel ou Parquet.

## JDBC

Champs : `url` (`jdbc:postgresql:`, `jdbc:mysql:`, `jdbc:sqlserver:`), `user`, `schemas`. Secret : `password`. Pas de JVM.

## REST

Champs : `base_url`, `openapi_url`, `streams` JSON (`stream`, `path`, `pointer`). Secret : `token`.

## Invariants

- Le tenant est toujours celui du jeton.
- Un hôte interdit est refusé.
- Les e-mails et colonnes marquées sensibles sont hachés avant Bronze.
- `createConnection` valide l’identifiant contre le catalogue plane.
