# Hébergé

Deux machines : control plane (app + Postgres control) et data plane (API, worker, Postgres plane, lac).

- TLS et reverse proxy : Caddy
- Postgres plane ouvert aux seuls rôles BI `g_<tenant>_bi`
- Clés d’atelier refusées (`DATA_PLANE_PLACEMENT=heberge`)
- Sauvegarde : `plane-admin backup` puis `plane-admin restore --stamp <stamp>`
- Effacement : `DELETE /v1/tenant` avec `X-Confirm-Tenant`

L’atelier local reste `make up`.
