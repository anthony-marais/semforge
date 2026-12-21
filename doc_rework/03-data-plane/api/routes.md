# Routes

38 opérations, rangées par ressource. Chaque route nomme l'action de droit qu'elle exige ([matrice](../socle/authentification-et-droits.md#matrice-des-droits)).

## Santé et tenant

| Méthode et chemin   | Action         | Entrée                               | Sortie                                                         |
| ------------------- | -------------- | ------------------------------------ | -------------------------------------------------------------- |
| `GET /healthz`      | aucune         | —                                    | `{status, version, placement, site, db, storage}`              |
| `POST /v1/tenant`   | `tenant.open`  | —                                    | `{tenant, status, created_at}` ; idempotent                    |
| `GET /v1/tenant`    | `tenant.read`  | —                                    | `{tenant, status, created_at, placement, site, plane_version}` |
| `DELETE /v1/tenant` | `tenant.erase` | en-tête `X-Confirm-Tenant: <tenant>` | `202 {status: erasing}`                                        |

## Catalogue

| Méthode et chemin    | Action         | Sortie                                                                                                                                       |
| -------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/connectors` | `catalog.read` | `[{id, label, config_schema, secret_fields, supports_append}]`                                                                               |
| `GET /v1/packs`      | `catalog.read` | `[{id, version, title, description, inputs, parameters, metrics, reports, suggestions}]` ; `suggestions` = questions proposées à l'assistant |

## Connexions et dépôts

| Méthode et chemin                                   | Action             | Entrée                                                                                              | Sortie                                                                                                   |
| --------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `GET /v1/connections`                               | `connection.read`  | —                                                                                                   | `[{id, connector, name, config, has_secret, last_test, last_load, selected_streams}]` ; jamais le secret |
| `POST /v1/connections`                              | `connection.write` | `{connector, name, config, secret}`                                                                 | `201 {id, …}` ; secret jamais renvoyé                                                                    |
| `GET /v1/connections/{id}`                          | `connection.read`  | —                                                                                                   | connexion + streams (sélection, mode, colonnes)                                                          |
| `PATCH /v1/connections/{id}`                        | `connection.write` | `{name?, config?, secret?, streams?: [{stream, selected, mode, cursor_column, sensitive_columns}]}` | connexion                                                                                                |
| `DELETE /v1/connections/{id}`                       | `connection.write` | —                                                                                                   | `204` ; `409 CONNECTION_IN_USE` si une définition la lie                                                 |
| `POST /v1/connections/{id}/test`                    | `connection.write` | —                                                                                                   | `{ok, code?, message?, latency_ms}` ; 10 s au plus                                                       |
| `POST /v1/connections/{id}/discover`                | `connection.write` | —                                                                                                   | `{streams: [{stream, columns}]}` ; 30 s au plus                                                          |
| `GET /v1/connections/{id}/streams/{stream}/preview` | `connection.read`  | `?limit=50`                                                                                         | `{extract_id, extracted_at, columns, rows}` depuis le Bronze                                             |
| `POST /v1/uploads`                                  | `connection.write` | `{filename, size_bytes}`                                                                            | `{upload_id, put_url, expires_at}`                                                                       |

## Runs

| Méthode et chemin           | Action      | Entrée                                                                                                                             | Sortie                             |
| --------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `POST /v1/runs`             | `run.write` | `{kind: "load", connection_id, streams?, accept_volume_drop?}` ou `{kind: "build", domain, target}` ou `{kind: "refresh", domain}` | `202 {runs: [{id, kind, status}]}` |
| `GET /v1/runs`              | `run.read`  | `?kind&status&connection_id&domain&since&limit&cursor`                                                                             | page de runs                       |
| `GET /v1/runs/{id}`         | `run.read`  | —                                                                                                                                  | run + étapes + usage               |
| `GET /v1/runs/{id}/logs`    | `run.read`  | `?cursor`                                                                                                                          | lignes de journal                  |
| `POST /v1/runs/{id}/cancel` | `run.write` | —                                                                                                                                  | run                                |

Relancer un run échoué = `POST /v1/runs` avec les mêmes paramètres.

## Domaines et définitions

| Méthode et chemin                           | Action             | Entrée                                                                     | Sortie                                                                                                            |
| ------------------------------------------- | ------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET /v1/domains/proposals`                 | `domain.write`     | —                                                                          | `[{pack, version, score, inputs: [{input, candidates: [{connection_id, stream, columns_map, missing, score}]}]}]` |
| `GET /v1/domains`                           | `domain.read`      | —                                                                          | `[{domain, state, signed_version, live_batch, draft_batch, schedule}]`                                            |
| `GET /v1/domains/{domain}`                  | `domain.read`      | —                                                                          | domaine + état détaillé                                                                                           |
| `PUT /v1/domains/{domain}`                  | `domain.write`     | `{status?: "active"\|"inactive", schedule?: {cadence, at_time, timezone}}` | domaine ; la première activation crée la définition v1 en brouillon                                               |
| `POST /v1/domains/{domain}/rollback`        | `domain.rollback`  | —                                                                          | `{signed_version, live_batch}`                                                                                    |
| `GET /v1/domains/{domain}/definition`       | `definition.read`  | —                                                                          | `{signed, draft, versions}`                                                                                       |
| `PUT /v1/domains/{domain}/definition`       | `definition.write` | `{pack_version?, bindings?, parameters?, metrics_meta?}`                   | brouillon `{version, content_hash, validation}`                                                                   |
| `POST /v1/domains/{domain}/definition/sign` | `definition.sign`  | `{content_hash}`                                                           | `{version, batch_id, signed_at}`                                                                                  |
| `GET /v1/domains/{domain}/lineage`          | `lineage.read`     | `?target=live`                                                             | `{nodes, edges, batch}`                                                                                           |

## Métriques, rapports, assistant, exports

| Méthode et chemin                 | Action                                | Entrée                                             | Sortie                                                                                                            |
| --------------------------------- | ------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET /v1/metrics`                 | `metric.read`                         | `?target=live`                                     | `[{name, label, domain, unit, time_aggregation, dimensions, version}]`                                            |
| `POST /v1/metrics/query`          | `metric.read` (+ `metric.read_draft`) | voir [query_metric](../semantique/query-metric.md) | résultat cité                                                                                                     |
| `GET /v1/reports`                 | `report.read`                         | —                                                  | rapports des domaines visibles                                                                                    |
| `POST /v1/reports/{id}/data`      | `report.read`                         | `{period, filters, target?}`                       | `{report, visuals: [{id, result}]}`                                                                               |
| `POST /v1/assistant/ask`          | `assistant.ask`                       | `{question, report_id?, target?}`                  | `{text, intent, citations, refused, reason?}`                                                                     |
| `GET /v1/exports/pbip`            | `export.pbip`                         | `?domain`                                          | archive zip                                                                                                       |
| `POST /v1/exports/bi-credentials` | `bi.credentials`                      | —                                                  | `{host, port, database, user, password}` ; le mot de passe n'est montré qu'une fois ; un nouvel appel le remplace |

## Statut et usage

| Méthode et chemin | Action        | Sortie                                                                               |
| ----------------- | ------------- | ------------------------------------------------------------------------------------ |
| `GET /v1/status`  | `status.read` | état des connexions, domaines, fraîcheurs ([statut](../statut-et-lignage/README.md)) |
| `GET /v1/usage`   | `usage.read`  | `?from&to` → usage par jour                                                          |

## Correspondance avec l'API actuelle

| Route actuelle                                                                                                | Devient                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/sources/submit`, `POST /v1/sources/stage`                                                           | `POST /v1/connections` puis `POST /v1/runs` (`load`)                                                                                                              |
| `POST /v1/sources/upload`                                                                                     | `POST /v1/uploads`                                                                                                                                                |
| `GET /v1/connectors/{source_definition_id}`                                                                   | `GET /v1/connectors` (schéma inclus)                                                                                                                              |
| `POST /v1/packs/detect`                                                                                       | `GET /v1/domains/proposals`                                                                                                                                       |
| `POST /v1/packs/build`, `POST /v1/packs/build-runs`, `GET /v1/packs/build/{run_id}`, `POST /v1/packs/compile` | `POST /v1/runs` (`build`), `GET /v1/runs/{id}`                                                                                                                    |
| `POST /v1/packs/rollback`                                                                                     | `POST /v1/domains/{d}/rollback`                                                                                                                                   |
| `GET /v1/packs/{domain}`, `GET /v1/packs/{domain}/mappings/{id}`                                              | `GET /v1/packs`, `GET /v1/domains/{d}/definition`                                                                                                                 |
| `POST /v1/packs/draft`, `POST /v1/packs/upgrade-plan`                                                         | Retirés (packs brouillons, plus tard) ; montée de version = `PUT …/definition` avec `pack_version`                                                                |
| `GET`, `POST /v1/semantics/draft/metrics`, `POST /v1/semantics/sign`, `GET /v1/semantics/models`              | `GET`, `PUT /v1/domains/{d}/definition`, `POST …/definition/sign`, `GET /v1/metrics`                                                                              |
| `GET /v1/lake/metrics`, `GET /v1/lake/metrics/{name}`                                                         | `GET /v1/metrics`, `POST /v1/metrics/query`                                                                                                                       |
| `GET /v1/lake/bronze`, `GET /v1/lake/bronze/preview`                                                          | `GET /v1/connections/{id}`, `GET …/streams/{stream}/preview`                                                                                                      |
| `GET /v1/lake/tables`, `GET /v1/lake/tables/preview`                                                          | `GET /v1/domains/{d}/lineage` ; aperçu du Gold retiré (les rapports le montrent)                                                                                  |
| `POST /v1/lake/purge`                                                                                         | `plane-admin purge` (exploitation, pas API)                                                                                                                       |
| `GET /v1/lineage/flux`, `GET /v1/lineage/openlineage/{load_id}`                                               | `GET /v1/domains/{d}/lineage`                                                                                                                                     |
| `GET /v1/observability/runs/{run_id}`, `GET /v1/observability/usage`                                          | `GET /v1/runs/{id}`, `GET /v1/usage`                                                                                                                              |
| `GET /v1/platform/health`, `POST /v1/platform/probe`                                                          | `GET /v1/status`, `POST /v1/connections/{id}/test`                                                                                                                |
| `POST /v1/catalog/*`, `DELETE /v1/catalog`                                                                    | Retirés (OpenMetadata)                                                                                                                                            |
| `POST /v1/match/propose`, `POST /v1/match/link`                                                               | v1.1, sous `/v1/domains/{d}/matches`                                                                                                                              |
| —                                                                                                             | Nouvelles : `POST`, `GET`, `DELETE /v1/tenant`, `POST /v1/assistant/ask`, `GET /v1/exports/pbip`, `POST /v1/exports/bi-credentials`, `POST /v1/reports/{id}/data` |

L'API actuelle compte 42 opérations, dont plusieurs doublons (trois façons de construire, deux de déposer, trois de lire une métrique). La nouvelle en compte 38, dont sept qui n'existaient pas (tenant, assistant, PBIP, accès Power BI, données de rapport), chacune avec un seul usage.
