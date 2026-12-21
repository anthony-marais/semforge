# Structure

```text
src/routes/          pages et API (auth, dashboard, health, plane/events, exports)
components/          ui, metric, sources, domains, reports
trpc/routers/        organization, sources, domains, metrics, assistant, admin
lib/auth, lib/plane, lib/email, lib/db
prisma/
```

Procédures : `publicProcedure`, `protectedProcedure`, `protectedAdminProcedure`, `protectedOrganizationProcedure`. Toujours filtrer par `organizationId`.
