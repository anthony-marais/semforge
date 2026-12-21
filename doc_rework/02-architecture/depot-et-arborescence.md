# Dépôt et arborescence

Un dépôt, deux applications, des contrats entre elles. Les noms `control-plane/` et `data-plane/` restent : l'équipe et la documentation les connaissent.

## Racine

```text
semforge/
├── control-plane/              app Next.js, sans site marketing
├── data-plane/                 service Python
├── contracts/                  ce que les deux plans partagent
├── deploy/
│   ├── atelier/                compose.yml, atelier.env (clés de développement, refusées hors atelier)
│   └── app/                    machine de l'app : compose.yml, Caddyfile, env.example, restore.sh, drill-restore.sh
├── recette/
│   └── editeur-saas/           banc fictif, générateur, oracles, parcours
├── docs/                       base de connaissance (ce dossier, une fois validé)
├── Makefile                    point d'entrée de toutes les commandes
├── .github/workflows/          CI
└── README.md
```

## `control-plane/`

```text
control-plane/
├── app/
│   ├── (auth)/                 sign-in, sign-up, verify, reset, invitation
│   ├── (app)/
│   │   ├── onboarding/
│   │   ├── o/[slug]/           home, reports (et reports/[id]/print pour le PDF), assistant, sources, domains, monitor, settings
│   │   └── admin/              users, organizations, data-planes, usage, audit
│   └── api/
│       ├── auth/[...all]/      Better Auth
│       ├── trpc/[trpc]/        tRPC
│       ├── exports/pbip/       flux du PBIP depuis le plane
│       ├── plane/events/       réception des événements du plane
│       └── health/             santé de l'app pour la sonde
├── components/                 ui/ (shadcn), metric/, reports/, domains/, sources/…
├── server/
│   ├── auth.ts                 configuration Better Auth
│   ├── db.ts                   client Prisma
│   ├── trpc/                   init, contexte, routers/ (un par module)
│   ├── plane/                  passerelle, client typé, signature des jetons, faux plane
│   ├── notifications/          règles, envoi, courriels
│   └── audit.ts
├── messages/                   en.json, fr.json
├── prisma/                     schema.prisma, migrations/
├── tests/                      Vitest
├── e2e/                        Playwright
└── Dockerfile                  image de l'app (Next.js en sortie standalone)
```

Détail : [structure du control plane](../04-control-plane/structure-du-code.md).

## `data-plane/`

```text
data-plane/
├── src/data_plane/
│   ├── app.py                  fabrique FastAPI (plane-api)
│   ├── worker.py               boucle du worker (plane-worker)
│   ├── cli.py                  plane-admin (commandes d'exploitation)
│   ├── core/                   configuration, jeton, droits, tenant, base, stockage, secrets, trace, erreurs
│   ├── tenants/
│   ├── connections/
│   ├── extract/                connecteurs, atterrissage, porte
│   ├── runs/                   file, étapes, planificateur, outbox
│   ├── packs/                  registre, détection, activation, liaisons
│   ├── build/                  projet dbt jetable, exécution, publication Gold
│   ├── semantic/               Ossie, moteur maison, définitions, query_metric
│   ├── assistant/
│   ├── exports/                rapports, PBIP
│   ├── status/                 statut, lignage
│   └── install/                gabarits d'installation (compose, Caddyfile, env) et leur rendu
├── packs/
│   └── saas_revenue/
│       ├── RELEASED            empreinte de chaque version publiée
│       └── 1.0.0/              pack.yaml, models/, tests/, metrics/, reports/, eval/, fixtures/
├── dbt/                        socle dbt : dbt_project.yml, macros, tests génériques
├── migrations/                 0001_init.sql, 0002_…
├── tests/                      unit/, integration/, packs/, attack/
├── Dockerfile                  une image pour plane-api, plane-worker et plane-admin
└── pyproject.toml
```

Détail : [structure du data plane](../03-data-plane/structure-du-code.md).

## `contracts/`

```text
contracts/
├── plane-api.openapi.json      exporté depuis FastAPI, commité
├── schemas/
│   ├── pack.schema.json
│   ├── report.schema.json
│   ├── ossie.schema.json       le sous-ensemble accepté
│   └── events.schema.json
├── vectors/                    jeton et événements signés avec une clé de test, vérifiés des deux côtés
└── ts/                         types générés pour le control plane
```

La CI régénère et compare : un écart non commité casse le build ([contrats](../06-contrats/README.md)).

## Outillage

| Outil               | Usage                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uv`                | Python 3.12, dépendances et scripts du plane                                                                                                      |
| `npm`               | Node, dépendances et scripts de l'app (comme aujourd'hui)                                                                                         |
| Docker Compose      | Atelier local et installation hébergée                                                                                                            |
| `make`              | Seule porte d'entrée : `make up`, `make test`, `make recette`, `make contracts` ([liste complète](../08-exploitation/atelier-local.md#commandes)) |
| Hooks de pré-commit | ruff, format, linter de l'app, vérification des secrets                                                                                           |

## Ce qui n'est plus dans le dépôt

- Le site marketing (blog, docs publiques, pages de prix) : il reste dans l'ancien dépôt, gelé ([ADR 09](decisions/adr-09-app-sans-site-marketing.md)).
- Les notebooks, `trials/`, les fixtures Odoo et le banc de détection générique : ils reviendront avec les packs qui en ont besoin.
