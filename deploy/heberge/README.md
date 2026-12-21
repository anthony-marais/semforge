# Hosted

Two machines: control plane (app + control Postgres) and data plane (API, worker, plane Postgres, lake).

- TLS and reverse proxy: Caddy
- Plane Postgres open only to BI roles `g_<tenant>_bi`
- Workshop keys refused (`DATA_PLANE_PLACEMENT=heberge`)
- Backup: `plane-admin backup` then `plane-admin restore --stamp <stamp>`
- Erasure: `DELETE /v1/tenant` with `X-Confirm-Tenant`

The local workshop remains `make up`.
