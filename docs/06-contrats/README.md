# Contrats

- JWT EdDSA, claims `iss`, `aud=data-plane`, `sub`, `tenant`, `role`, `act?`, `iat`, `exp` ≤ 300 s, `jti`
- `pack.yaml`, Ossie, rapport JSON, événements signés
- `contracts/plane-api.openapi.json` exporté depuis FastAPI
- Vecteurs `contracts/vectors/jwt.json` et `events.json`

`make contracts` régénère ; un écart casse la CI.
