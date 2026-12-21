# Contrat connecteur

Un connecteur Semforge expose quatre opérations. Le catalogue est fermé : `postgres`, `stripe`, `hubspot`, `csv`. Un futur MySQL n’ajoute qu’une implémentation de ce contrat.

L’écran Sources lit `GET /v1/connectors`. Il n’affiche que les connecteurs enregistrés dans `data-plane/src/data_plane/connectors.py`. Quatre tuiles signifie quatre implémentations, pas un catalogue masqué.

## Catalogue

`GET /v1/connectors` renvoie, pour chaque source :

- `id`, `label`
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

## CSV

Upload puis `upload_id`, `filename`, `stream`.

## Stripe

Champs : `account_label`, `api_base`. Secret : `api_key`.

## HubSpot

Champs : `account_label`, `api_base`. Secret : `access_token`. Stream `companies`, entrée pack `crm_company`.

## Invariants

- Le tenant est toujours celui du jeton.
- Un hôte interdit est refusé.
- Les e-mails et colonnes marquées sensibles sont hachés avant Bronze.
- `createConnection` valide l’identifiant contre le catalogue plane.
