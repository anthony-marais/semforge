# API

Préfixe `/v1`. Chaque route déclare une action de droit.

Santé et tenant : `GET /healthz`, `POST/GET/DELETE /v1/tenant`.

Catalogue : `GET /v1/connectors`, `GET /v1/packs`, `GET /v1/packs/{id}?version=`.

Connexions : liste, création, détail, patch, delete, test, discover, preview, `POST /v1/uploads`.

Runs : `POST /v1/runs` (`load` | `build` | `refresh`), liste, détail, logs, cancel.

Domaines : proposals, liste, détail, `PUT`, rollback, définition, sign, lineage, **`GET /v1/domains/{d}/build`**.

Métriques : `GET /v1/metrics`, `POST /v1/metrics/query`, **`POST /v1/metrics/explain`**, **`POST /v1/metrics/reconcile`**.

Identité : `GET/PUT /v1/domains/{d}/identity`.

Rapports, assistant, PBIP, identifiants BI, statut, usage.

Les ajouts v1 élargie sont en gras dans l’esprit : build, explain, reconcile, identity.
