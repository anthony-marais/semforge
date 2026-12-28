# API

Préfixe `/v1`. Chaque route déclare une action de droit.

Santé et tenant : `GET /healthz`, `POST/GET/DELETE /v1/tenant`.

Catalogue : `GET /v1/connectors`, `GET /v1/packs`, `GET /v1/packs/{id}?version=`.

Connexions : liste, création, détail, patch, delete, test, discover, preview, `POST /v1/uploads`.

Runs : `POST /v1/runs` (`load` | `build` | `refresh`), liste, détail, logs, cancel.

Domaines : proposals, liste, détail, `PUT`, rollback, définition, sign, lineage, **`GET /v1/domains/{d}/build`**.

Ontologie : après Discover, `GET /v1/ontology/knowledge` lit les ontologies de domaine, le glossaire et les modèles tenant retenus. `POST /v1/ontology/runs` propose Domain Discovery et le mapping depuis le catalogue source. `POST /v1/ontology/domains/retain` retient un candidat et compile le modèle tenant. `GET /v1/ontology` relit le dernier brouillon. Aucune activation automatique. Bronze se charge ensuite, avant le build.

Métriques : `GET /v1/metrics`, `POST /v1/metrics/query`, **`POST /v1/metrics/explain`**, **`POST /v1/metrics/reconcile`**.

Identité : `GET/PUT /v1/domains/{d}/identity`.

Rapports : `GET /v1/reports` liste les rapports des domaines signés ; `POST /v1/reports/{id}/data` lit les métriques Ossie du pack. Assistant, `GET /v1/exports/pbip?domain=`, `POST /v1/exports/bi-credentials`, statut, usage.

Les ajouts v1 élargie sont en gras dans l’esprit : build, explain, reconcile, identity.
