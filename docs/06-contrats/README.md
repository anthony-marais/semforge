# Contracts

- JWT EdDSA, claims `iss`, `aud=data-plane`, `sub`, `tenant`, `role`, `act?`, `iat`, `exp` ≤ 300 s, `jti`
- `pack.yaml`, Ossie, ontologie, glossaire, JSON report, signed events
- Schémas : `contracts/schemas/ossie.schema.json`, `ontology.schema.json`, `glossary.schema.json`, `canonical.schema.json`
- `contracts/plane-api.openapi.json` exported from FastAPI
- Vectors `contracts/vectors/jwt.json` and `events.json`

`make contracts` regenerates; a mismatch breaks CI.
