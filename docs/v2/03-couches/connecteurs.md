# Connecteurs V2

Le contrat v1 tient : `test`, `discover`, `extract`, `preview`. Le catalogue cesse d’être fermé à quatre sources.

## Règle d’entrée

Un connecteur entre dans `GET /v1/connectors` seulement s’il tient les quatre opérations, chiffre ses secrets dans le plane, hache les colonnes sensibles avant Bronze, et refuse un hôte interdit. L’écran Sources n’invente pas une tuile sans implémentation.

## Familles à ouvrir

| Famille      | Exemples                                                    | Rôle                                   |
| ------------ | ----------------------------------------------------------- | -------------------------------------- |
| Bases        | Postgres, MySQL, SQL Server                                 | Tables applicatives                    |
| Entrepôts    | fichiers Parquet                                            | Extracts déjà tabulaires               |
| SaaS finance | Stripe et équivalents                                       | Objets de facturation                  |
| SaaS CRM     | HubSpot et équivalents                                      | Identité, comptes                      |
| Fichiers     | CSV, Excel, dépôts S3                                       | Un ou plusieurs streams                |
| Documents    | PDF, tickets, pages                                         | Entrée RAG, pas métrique               |
| Générique    | JDBC (`postgresql` / `mysql` / `sqlserver`), REST / OpenAPI | Porte pour un client sans tuile nommée |

Le catalogue livre `postgres`, `mysql`, `sqlserver`, `stripe`, `hubspot`, `csv`, `excel`, `parquet`, `s3`, `documents`, `jdbc`, `rest`. Chaque tuile tient test, discover, extract, preview. Snowflake, BigQuery, Salesforce et Oracle restent hors de cette ouverture. JDBC n’embarque pas de JVM.

## Invariants

Le tenant est celui du jeton. Extract copie vers Bronze. Pas de lecture live des sources pour un chiffre. Un connecteur documentaire alimente le RAG, jamais `query_metric`.

Discover des bases Postgres, MySQL et SQL Server expose `primary_key` et `foreign_keys` quand le catalogue les porte. CSV, Stripe et les sources sans contrainte restent sans FK. Discovery ne copie aucune ligne.
