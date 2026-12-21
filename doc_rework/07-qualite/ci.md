# CI

Aujourd'hui, les quatre workflows du dépôt (`ci-data-plane`, `ci-control-plane`, `security`, `vice-security`) sont en déclenchement manuel (« TEMPORARILY DISABLED ») : rien ne bloque une fusion. Dans le nouveau dépôt, la CI bloque dès R0, avant la première ligne de fonctionnalité.

## Workflows

| Workflow      | Déclencheur                                                                     | Tâches                                                                                       |
| ------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `ci.yml`      | PR vers `develop` ou `main`, push sur `develop`                                 | Filtre des chemins, puis les tâches ci-dessous                                               |
| `nightly.yml` | Chaque nuit, sur `develop`                                                      | Recette complète, Playwright, évaluation de l'assistant en mode modèle, scan des dépendances |
| `release.yml` | Tag `vX.Y.Z` sur `main`, ou candidate `vX.Y.Z-rc.N` sur une branche `release/*` | Images, SBOM, signature des images                                                           |

## Tâches de `ci.yml`

| Tâche               | Contenu                                                                                                                      | Si                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `plane-quality`     | `ruff check`, `ruff format --check`, `mypy` sur `core/` et `semantic/`, contrats import-linter, unitaires, garde de licences | `data-plane/**` ou `contracts/**` change                   |
| `packs`             | Registre (schémas, périmètre, `RELEASED`), `dbt build` des fixtures de chaque version                                        | `data-plane/packs/**` ou `data-plane/dbt/**` change        |
| `plane-integration` | Postgres et SeaweedFS en conteneurs ; intégration et suite d'attaque                                                         | `data-plane/**` change                                     |
| `app-quality`       | `oxlint`, `oxfmt --check`, `tsc`, Vitest, build Next.js                                                                      | `control-plane/**` ou `contracts/**` change                |
| `contracts`         | `make contracts` puis `git diff --exit-code contracts/`                                                                      | Toujours                                                   |
| `contract-suite`    | `tests/contract/` contre le faux plane, puis contre le plane lancé par `plane-integration`                                   | Un des deux plans change                                   |
| `recette`           | `make recette`                                                                                                               | `data-plane/**` ou `recette/**` change                     |
| `secrets`           | gitleaks sur le diff                                                                                                         | Toujours                                                   |
| `gate`              | Échoue si une tâche requise par les chemins modifiés n'a pas réussi                                                          | Toujours ; seule tâche exigée par la protection de branche |

## Règles

- Actions épinglées par SHA (comme aujourd'hui).
- Durée visée d'une PR complète : moins de 15 minutes. Au-delà, on parallélise avant d'ajouter des tâches.
- Aucun secret réel en CI : clés et mots de passe de test publiés dans le dépôt, refusés hors atelier par les contrôles de démarrage ([placements](../02-architecture/placements.md)).
- Une tâche désactivée « temporairement » porte une date de réactivation et un ticket ; la tâche `gate` la signale.
- `develop` et `main` sont protégées : PR obligatoire, `gate` vert, pas de force-push.
