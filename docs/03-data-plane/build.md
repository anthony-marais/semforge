# Build exposé à l’atelier

`GET /v1/domains/{d}/build?target=draft|live`

Rend : manifeste, `run_results`, DAG (nœuds et arêtes), tests, rejets, santé (fraîcheur, dérive), aperçu borné. Comparaison de deux `batch_id`.

Droit `lineage.read` (editor et admin). Le reader n’y a pas accès.
