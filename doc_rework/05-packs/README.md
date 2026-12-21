# 05 — Packs

Un pack est un domaine métier livré prêt à l'emploi. Il porte toute la règle métier : SQL dbt écrit à la main, paramètres signables, tests, métriques, rapports. Le plane ne contient aucune règle métier ; il exécute des packs ([ADR 03](../02-architecture/decisions/adr-03-regles-metier-dans-le-pack.md)). Fonctionnement côté plane : [packs](../03-data-plane/packs/README.md).

## Packs prévus

| Pack                          | Statut                                | Doc                                    |
| ----------------------------- | ------------------------------------- | -------------------------------------- |
| `saas_revenue` (Revenus SaaS) | v1 : `1.0.0` ; v1.1 : `1.1.0`         | [revenus-saas](revenus-saas/README.md) |
| `sales`, `finance`            | Plus tard, quand un client les achète | Reprendre `docs/03-data-products/`     |

## Contenu d'une version

```text
data-plane/packs/<pack>/
├── RELEASED                    une ligne par version publiée : version et empreinte du dossier
└── <version>/
    ├── pack.yaml               identité, entrées, paramètres, règles fixes, Gold, suggestions
    ├── models/
    │   ├── staging/            une vue par entrée et par méthode
    │   ├── intermediate/       application des paramètres
    │   └── gold/               tables publiées, documentées dans schema.yml
    ├── tests/                  tests singuliers
    ├── metrics/<pack>.ossie.yaml
    ├── reports/*.json
    ├── eval/questions.yaml
    └── fixtures/
        ├── inputs/             petits CSV d'entrée, un par entrée
        ├── definitions/        définitions de test (paramètres, constantes)
        └── expected/           attendus calculés à la main
```

Formats : [pack.yaml](../06-contrats/pack-yaml.md), [Ossie](../06-contrats/ossie-sous-ensemble.md), [rapport](../06-contrats/rapport-json.md).

## Règles

1. Toute règle qui change un chiffre est soit fixe dans le SQL du pack (et écrite dans `fixed_rules`), soit un paramètre signable. Rien d'implicite.
2. Le SQL respecte les [règles d'écriture](../03-data-plane/construction/projet-dbt.md#règles-décriture-du-sql-dun-pack) : pas de `now()`, ordres totaux, arrondi unique.
3. Une version publiée ne change plus ; corriger, c'est publier la suivante.
4. Un pack a ses fixtures et ses attendus ; la CI fait tourner `dbt build` dessus à chaque PR.
5. Dix métriques au plus par pack au départ : chaque métrique de plus est une définition à défendre devant un CFO.

## Ajouter un pack

[Gabarit](gabarit/README.md).
