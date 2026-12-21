# 06 — Contrats

Ce que les deux plans, les packs et les outils partagent. Chaque contrat a une seule source de vérité, un fichier commité dans `contracts/`, et un contrôle en CI qui casse au premier écart.

| Contrat         | Fichier                                                                 | Source de vérité                     | Lu par                                               | Page                                     |
| --------------- | ----------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------- | ---------------------------------------- |
| API du plane    | `contracts/plane-api.openapi.json`, `contracts/ts/`                     | Routes et modèles Pydantic du plane  | Passerelle du control plane                          | [routes](../03-data-plane/api/routes.md) |
| Jeton           | `contracts/vectors/jwt.json`                                            | Cette doc                            | Control plane (signe), plane (vérifie)               | [jwt](jwt.md)                            |
| `pack.yaml`     | `contracts/schemas/pack.schema.json`                                    | Le schéma                            | Registre des packs, CI                               | [pack.yaml](pack-yaml.md)                |
| Métriques Ossie | `contracts/schemas/ossie.schema.json`                                   | Le schéma + le contrôle de périmètre | Registre, moteur, PBIP                               | [Ossie](ossie-sous-ensemble.md)          |
| Rapport         | `contracts/schemas/report.schema.json`                                  | Le schéma                            | Registre, écran, PDF, PBIP                           | [rapport](rapport-json.md)               |
| Événements      | `contracts/schemas/events.schema.json`, `contracts/vectors/events.json` | Le schéma                            | Outbox du plane, route d'événements du control plane | [événements](evenements.md)              |

## Règles

1. Un contrat change dans la même PR que son code, des deux côtés.
2. `make contracts` régénère `plane-api.openapi.json` et `contracts/ts/` ; la CI relance la commande et refuse un écart non commité.
3. Les vecteurs (`contracts/vectors/`) sont des exemples signés avec une clé de test publiée dans le même fichier. Le control plane et le plane les vérifient chacun dans leurs tests : une divergence d'implémentation casse les deux côtés.
4. L'API est versionnée par son préfixe (`/v1`) ; les schémas portent un `$id` versionné (`https://semforge.eu/schemas/pack/1`) ; un événement porte `version`.
5. Ajouter un champ facultatif ne change pas de version. Retirer ou renommer un champ, ou rendre un champ obligatoire, en change.

## Ce qui n'est pas un contrat

- Le schéma de `plane.*` : interne au plane, migré par les fichiers SQL numérotés de `data-plane/migrations/` (`plane-admin migrate`).
- Le schéma Prisma : interne au control plane.
- Le SQL compilé par le moteur : `sql_hash` sert au support et aux instantanés de tests, pas aux appelants.
