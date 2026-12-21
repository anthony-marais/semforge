# Gabarit : ajouter un pack

Un pack entre quand un client l'achète et que ses choix sont connus. Compter deux à quatre semaines pour un pack de la taille de Revenus SaaS.

## Étapes

| #   | Étape                                                                             | Sortie                                    | Preuve                                      |
| --- | --------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------- |
| 1   | Écrire la fiche : promesse, sponsor, chiffres, choix qui font diverger, hors pack | `docs/03-data-products/<pack>.md`         | Relue par un client                         |
| 2   | Fixer les entrées canoniques et leurs méthodes                                    | `pack.yaml` → `inputs`                    | Validé par `pack.schema.json`               |
| 3   | Écrire les fixtures et les attendus **à la main**, avant le SQL                   | `fixtures/`                               | Relues par une deuxième personne            |
| 4   | Écrire les modèles `staging`, `intermediate`, `gold`                              | `models/`                                 | `dbt build` vert sur les fixtures           |
| 5   | Déclarer les paramètres et les règles fixes, avec leurs explications              | `pack.yaml` → `parameters`, `fixed_rules` | Chaque option a un attendu de fixtures      |
| 6   | Écrire les tests (bloquants, avertissements)                                      | `models/**/schema.yml`, `tests/`          | Un test qui échoue volontairement par règle |
| 7   | Écrire les métriques Ossie                                                        | `metrics/`                                | Dans le périmètre du moteur                 |
| 8   | Écrire le rapport et les questions d'évaluation                                   | `reports/`, `eval/`                       | Évaluation verte en mode règles             |
| 9   | Brancher sur une recette (fictive ou réelle anonymisée)                           | `recette/<pack>/`                         | `make recette` vert                         |
| 10  | Publier la version                                                                | `RELEASED`                                | Checklist de version                        |

## Squelette de `pack.yaml`

```yaml
id: <pack>
version: 1.0.0
title: { en: …, fr: … }
description: { en: …, fr: … }
owner_role: finance
grain: …

inputs:
  <input>:
    required: true
    key: [<col>, …]
    methods:
      table: { connectors: [postgres, csv], stream_hints: [<nom>] }
    columns:
      <col>: { type: string, required: true, synonyms: […] }
    constants: {}

parameters:
  <param>:
    question: { en: …, fr: … }
    default: <option>
    options:
      <option>: { en: …, fr: … }
      <autre>: { en: …, fr: …, needs: [<input>.<col>] }

fixed_rules:
  - { en: …, fr: … }

gold: [<tables>]
metrics: metrics/<pack>.ossie.yaml
reports: [reports/<report>.json]
eval: eval/questions.yaml
suggestions:
  - { en: …, fr: … }
```

## Ce qu'un pack ne fait pas

- Lire une source directement : il lit les entrées liées, par les macros du socle.
- Écrire du Python : la règle est en SQL, testée par dbt.
- Appeler `now()` ou un service externe : tout ce qui varie est une variable, une entrée ou un paramètre.
- Publier une métrique hors du périmètre du moteur : on simplifie la métrique ou on précalcule dans le Gold.
