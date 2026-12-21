# Socle

Configuration, contrôles de placement, erreurs à code stable, identifiants UUID v7, journaux JSON, base, stockage, secrets, JWT, matrice des droits.

`GET /healthz` : `{status, version, placement, site, db, storage}` sans jeton.

Toute autre route exige `Authorization: Bearer` EdDSA. `plane-admin migrate` applique les SQL numérotés. Le plane refuse de démarrer si la base n’est pas à jour.
