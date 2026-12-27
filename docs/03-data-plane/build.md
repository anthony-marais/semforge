# Build exposé à l’atelier

`GET /v1/domains/{d}/build?target=draft|live`

Rend : manifeste, `run_results`, DAG (nœuds, arêtes, statut), tests, rejets, santé (fraîcheur, dérive), aperçu borné, Silver, impact amont/aval, historique de run filtré tenant. Comparaison de deux `batch_id`. Le brouillon se relance depuis l’atelier. Un SQL hors `SELECT` / `WITH` est refusé.

Droit `lineage.read` (editor et admin). Le reader n’y a pas accès.
