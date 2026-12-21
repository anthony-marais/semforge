# Vue d’ensemble

Le navigateur parle au control plane TanStack. Le control plane signe un JWT de 5 minutes et appelle le data plane. Le plane extrait les sources, écrit le Bronze, construit le Gold, sert `query_metric`. Power BI lit le Gold en ligne avec un rôle dédié.

```text
Navigateur → TanStack Start (tRPC, Better Auth) → Postgres control
                 │ HTTPS + JWT 5 min
                 ▼
            plane-api / plane-worker → Postgres plane + SeaweedFS
                 │
                 ▼
            Postgres / Stripe / HubSpot / CSV du client
```

Le worker livre des événements signés à `POST /api/plane/events`.
