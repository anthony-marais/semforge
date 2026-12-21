# API du plane

Une API HTTP JSON, appelée par le control plane seul. Elle répond vite ou crée un run ; elle ne fait jamais attendre un travail long.

## Principes

| Sujet            | Règle                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Version          | Tout sous `/v1`. Ajouter un champ ou une route ne casse rien ; retirer ou changer un sens ouvre `/v2`    |
| Authentification | Jeton EdDSA sur toutes les routes sauf `GET /healthz` ([droits](../socle/authentification-et-droits.md)) |
| Tenant           | Seulement depuis le jeton. Aucune route ne prend le tenant en chemin ou en corps                         |
| Travail long     | `202 Accepted` + identifiants de run ; on suit le run par `GET /v1/runs/{id}` ou par événement           |
| Idempotence      | `Idempotency-Key` accepté sur tout `POST` qui crée ; la première réponse est rejouée pendant 24 h        |
| Pagination       | Par curseur : `?limit=50&cursor=…` → `{items, next_cursor}`                                              |
| Nombres          | Montants et valeurs de métriques en chaînes décimales (`"14302.41"`) ; jamais en flottant                |
| Dates            | ISO 8601 en UTC ; mois en `YYYY-MM`                                                                      |
| Erreurs          | `{"code": "SOURCE_AUTH_FAILED", "message": "…", "detail": {…}, "trace_id": "…"}`                         |
| Limites          | Corps ≤ 1 Mo (sauf CSV, qui passe par le lac) ; 20 requêtes par seconde par tenant                       |
| Trace            | `traceparent` en entrée et en sortie                                                                     |

## Codes HTTP

| Statut                                          | Quand                                                                                                     |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 200, 201, 202, 204                              | Succès                                                                                                    |
| 400 `VALIDATION_FAILED`                         | Corps mal formé                                                                                           |
| 401 `AUTH_INVALID_TOKEN`                        | Jeton absent, invalide, expiré                                                                            |
| 403 `AUTH_FORBIDDEN`, `IMPERSONATION_FORBIDDEN` | Rôle insuffisant, ou action interdite à un jeton qui porte `act`                                          |
| 404                                             | Objet inconnu **dans ce tenant** (un objet d'un autre tenant est aussi « inconnu »)                       |
| 409                                             | Conflit d'état : `CONNECTION_IN_USE`, `DEFINITION_HASH_MISMATCH`, `DRAFT_NOT_BUILT`, `DRAFT_TESTS_FAILED` |
| 410 `TENANT_ERASED`                             | Tenant effacé                                                                                             |
| 422 `OUT_OF_PERIMETER`, `UNKNOWN_DIMENSION`     | Requête de métrique hors de ce que le moteur sait faire                                                   |
| 429 `RATE_LIMITED`                              | Limite par tenant                                                                                         |
| 503 `PLANE_UNAVAILABLE`                         | Base ou stockage indisponible                                                                             |

## Contrat

- FastAPI produit l'OpenAPI ; `make contracts` l'écrit dans `contracts/plane-api.openapi.json` et régénère les types du control plane.
- La CI échoue si le fichier commité diffère de celui produit.
- Chaque route a un exemple de réponse dans l'OpenAPI ; le faux plane du control plane s'en sert.

Liste des routes : [routes](routes.md).
