# Runs

`load` : connect → extract → land → gate.
`build` : prepare → dbt → export → publish.
`refresh` : loads des connexions liées, puis rebuild du brouillon s’il diffère de la définition signée, sinon rebuild du live avec la définition déjà signée. Un refresh ne publie jamais un brouillon non signé.

File Postgres, `SKIP LOCKED`, battement de cœur, reprise transitoire, annulation, idempotence. Outbox et événement `run.failed`. Codes d’erreur stables (`SOURCE_*`, `TEST_BLOCKING_FAILED`, …).
