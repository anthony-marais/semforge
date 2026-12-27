# Socle

Configuration, contrôles de placement, erreurs à code stable, identifiants UUID v7, journaux JSON, base, stockage, secrets, JWT, matrice des droits.

`GET /healthz` : `{status, version, placement, site, db, storage}` sans jeton.

Isolation : `plane_api` et `plane_worker` ne sont plus SUPERUSER. Le DDL Gold passe par `plane_runtime`. Les lectures Gold font `SET LOCAL ROLE` du rôle tenant. `GET /v1/runs/{id}/logs` filtre par `tenant_id`.

Toute autre route exige `Authorization: Bearer` EdDSA. `plane-admin migrate` applique les SQL numérotés. Le plane refuse de démarrer si la base n’est pas à jour.
