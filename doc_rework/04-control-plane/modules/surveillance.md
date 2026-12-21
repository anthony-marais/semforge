# Surveillance

Routeur `monitor`. Écran [surveillance](../../01-produit/ecrans/surveillance.md).

## Procédures

| Procédure       | Appel au plane                                       | Rôle       |
| --------------- | ---------------------------------------------------- | ---------- |
| `status`        | `GET /v1/status`                                     | integrator |
| `runs`          | `GET /v1/runs` (filtres, curseur)                    | integrator |
| `run`           | `GET /v1/runs/{id}`                                  | integrator |
| `logs`          | `GET /v1/runs/{id}/logs`                             | integrator |
| `retry`         | `POST /v1/runs` avec les paramètres du run d'origine | integrator |
| `cancel`        | `POST /v1/runs/{id}/cancel`                          | integrator |
| `usage`         | `GET /v1/usage`                                      | admin      |
| `notifications` | Prisma : `Notification` de l'organisation            | integrator |

## Règles

- **Retry** n'apparaît que pour un échec transitoire dont les tentatives sont épuisées ; un échec permanent affiche l'action du catalogue d'erreurs.
- Le détail d'un run affiche l'identifiant de trace avec un bouton de copie.
- La liste se pagine par curseur ; le filtre est passé au plane, jamais appliqué côté control plane.

## Tests

- Un run `SOURCE_AUTH_FAILED` n'a pas de bouton **Retry** et affiche « Replace the secret ».
- `retry` crée un nouveau run avec les mêmes paramètres et une nouvelle `Idempotency-Key`.
