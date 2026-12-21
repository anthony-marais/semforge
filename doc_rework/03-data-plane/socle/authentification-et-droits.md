# Authentification et droits

Le plane n'a pas d'utilisateurs : il fait confiance à un jeton court signé par le control plane, puis applique sa propre matrice de droits. Reprend l'ADR 0002.

## Vérification du jeton

Pour chaque requête sauf `GET /healthz` :

1. En-tête `Authorization: Bearer <jeton>` présent, sinon `401 AUTH_INVALID_TOKEN`.
2. En-tête du jeton : `alg = EdDSA` exactement ; `kid` connu dans `CONTROL_PLANE_JWT_PUBLIC_KEYS`. Tout autre algorithme, `none` compris, est refusé.
3. Signature valide.
4. `iss` = `CONTROL_PLANE_JWT_ISSUER`, `aud` = `data-plane`.
5. `exp` dans le futur, `iat` dans le passé, `exp - iat` ≤ 300 secondes, tolérance d'horloge 30 secondes.
6. `tenant` conforme à `^t[a-z0-9]{11}$`, `role` dans `admin`, `editor`, `reader`, `sub` non vide.

Le résultat est un `Caller(tenant, sub, role, act, trace_id)`. Spécification du jeton : [jwt](../../06-contrats/jwt.md).

## Matrice des droits

Une action par opération. Chaque route déclare son action avec la dépendance `require("…")`.

| Action              | reader | editor | admin | Routes                                                     |
| ------------------- | :----: | :----: | :---: | ---------------------------------------------------------- |
| `tenant.open`       |        |        |   ✓   | `POST /v1/tenant`                                          |
| `tenant.read`       |   ✓    |   ✓    |   ✓   | `GET /v1/tenant`                                           |
| `tenant.erase`      |        |        |  ✓ ¹  | `DELETE /v1/tenant`                                        |
| `catalog.read`      |   ✓    |   ✓    |   ✓   | `GET /v1/connectors`, `GET /v1/packs`                      |
| `connection.read`   |        |   ✓    |   ✓   | `GET /v1/connections…`                                     |
| `connection.write`  |        |   ✓    |   ✓   | création, modification, test, découverte, dépôt            |
| `run.read`          |        |   ✓    |   ✓   | `GET /v1/runs…`                                            |
| `run.write`         |        |   ✓    |   ✓   | `POST /v1/runs`, annulation                                |
| `domain.read`       |  ✓ ²   |   ✓    |   ✓   | `GET /v1/domains…`                                         |
| `domain.write`      |        |   ✓    |   ✓   | activer, désactiver, planifier, propositions               |
| `domain.rollback`   |        |        |   ✓   | `POST /v1/domains/{d}/rollback`                            |
| `definition.read`   |  ✓ ²   |   ✓    |   ✓   | `GET /v1/domains/{d}/definition`                           |
| `definition.write`  |        |   ✓    |   ✓   | `PUT /v1/domains/{d}/definition`                           |
| `definition.sign`   |        |        |  ✓ ¹  | `POST /v1/domains/{d}/definition/sign`                     |
| `metric.read`       |   ✓    |   ✓    |   ✓   | `GET /v1/metrics`, `POST /v1/metrics/query` (cible `live`) |
| `metric.read_draft` |        |   ✓    |   ✓   | cible `draft`                                              |
| `report.read`       |   ✓    |   ✓    |   ✓   | `GET /v1/reports`, `POST /v1/reports/{id}/data`            |
| `assistant.ask`     |   ✓    |   ✓    |   ✓   | `POST /v1/assistant/ask`                                   |
| `export.pbip`       |        |   ✓    |   ✓   | `GET /v1/exports/pbip`                                     |
| `bi.credentials`    |        |        |  ✓ ¹  | `POST /v1/exports/bi-credentials`                          |
| `lineage.read`      |        |   ✓    |   ✓   | `GET /v1/domains/{d}/lineage`                              |
| `status.read`       |  ✓ ²   |   ✓    |   ✓   | `GET /v1/status`                                           |
| `usage.read`        |        |        |   ✓   | `GET /v1/usage`                                            |

¹ Refusé si le jeton porte `act` (usurpation) : `403 IMPERSONATION_FORBIDDEN`. Un jeton de support (`sub` = `act`) n'a droit qu'aux actions de lecture ([jwt](../../06-contrats/jwt.md#trois-formes)).
² Vue réduite pour `reader` : domaines signés seulement, définition signée seulement, fraîcheur sans détail des runs.

La matrice vit dans `core/policy.py` sous forme de table. Un test vérifie que chaque route déclarée dans l'OpenAPI a une action, et que chaque action a au moins un test d'accès refusé.

## Ce que le plane ne fait pas

- Il ne connaît pas les rôles du control plane (`owner`, `integrator`) : la correspondance est faite avant de signer le jeton.
- Il ne garde pas de session.
- Il n'applique pas de quota par utilisateur ; il limite par tenant (`429 RATE_LIMITED` au-delà de 20 requêtes par seconde soutenues).

## Jeton rejoué

Le `jti` est journalisé. La v1 n'ajoute pas de cache anti-rejeu : un jeton de 5 minutes sur TLS, et l'en-tête `Idempotency-Key` sur les écritures, suffisent. À revoir si le plane est exposé hors d'un réseau maîtrisé.
