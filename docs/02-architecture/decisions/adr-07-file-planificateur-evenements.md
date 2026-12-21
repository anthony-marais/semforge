# ADR 07 — File, planificateur, événements

**Accepté.** Runs dans Postgres, worker, planificateur de refresh, outbox, webhook signé vers le control plane. Le SaaS ne sonde pas le plane pour les changements d’état.
