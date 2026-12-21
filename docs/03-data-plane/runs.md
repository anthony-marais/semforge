# Runs

`load` : connect → extract → land → gate.
`build` : prepare → dbt → export → publish.
`refresh` : loads des connexions liées + build live.

File Postgres, `SKIP LOCKED`, battement de cœur, reprise transitoire, annulation, idempotence. Outbox et événement `run.failed`. Codes d’erreur stables (`SOURCE_*`, `TEST_BLOCKING_FAILED`, …).
