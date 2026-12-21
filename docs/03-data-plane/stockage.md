# Stockage

## Base plane

Schéma `plane` : tenants, connections, streams, uploads, extracts, activations, schedules, definitions, gold_batches, runs, logs, usage, outbox, identity_pairs.

Schémas Gold : `g_<tenant>__<domain>` (live), `__draft`, `__prev`, `__next`.

Rôles : `plane_owner`, `plane_api`, `plane_worker`, `plane_backup`, `g_<tenant>_live`, `g_<tenant>_draft`, `g_<tenant>_bi`.

## Lac

Bucket `lake`. Clé `<tenant>/bronze/...`, `uploads/`, `silver/`, `runs/`. Garde de préfixe : le tenant vient du jeton. Bronze : copie fidèle + `_extract_id` + `_extracted_at`, colonnes sensibles hachées.
