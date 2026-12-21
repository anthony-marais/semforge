# ADR 01 — Deux plans, une porte

**Accepté.** Control plane et data plane, deux Postgres. Une seule porte : la passerelle HTTP + JWT. Le SaaS ne lit pas le Gold directement.
