# Structure, pile et méthodologie

Cette page décrit le dépôt tel qu’il tourne aujourd’hui : promesse, pile, couches, écrans, et méthode de construction. Les pages numérotées de `docs/` restent le détail. `doc_rework/` est la photographie d’origine. `graphisme/` porte la marque.

## Promesse

Semforge est une **plateforme data de bout en bout**. Les sources disparates deviennent des lectures signées. Aujourd’hui le pack revenus SaaS est la première activation.

1. Brancher des sources (Postgres, MySQL, Stripe, HubSpot, CSV, documents).
2. Juste après, lire l’ontologie de domaine, mapper les streams, activer le pack `saas_revenue`, lier, figer six choix de calcul.
3. Construire un Gold, comparer le brouillon au live, résoudre les identités.
4. Signer. Rien n’est publié sans signature.
5. Lire, expliquer, réconcilier, exporter, interroger l’assistant. Chaque montant cite `mrr@version`, la fraîcheur et la qualité.

L’interface produit est en anglais. Cette documentation est en français.

## Méthodologie

La construction suit quatre règles stables.

**Invariants d’abord.** Deux plans, une porte. Aucune ligne client ni secret de source dans le SaaS. Un chiffre sort uniquement de `query_metric` sur le Gold. L’IA classe une intention ; le code compose la réponse. Les règles métier vivent dans le SQL du pack et les paramètres signés. Voir [00-cadrage/invariants.md](00-cadrage/invariants.md).

**Juges d’abord.** L’oracle recette est calculé hors pipeline (`generate.py`, `expected_mrr.json`). `make recette` charge la base fictive, construit, signe, lit, et fait tourner les juges ajoutés (écart Stripe, mouvements, HubSpot). Un changement de plane exige un redémarrage de `plane-api` (uvicorn sans reload), puis la recette.

**Tranches fermées par une preuve.** Chaque livrable a une preuve écran ou recette. v1 = R0 à R8. HubSpot, pack 1.1.0 en brouillon, mouvements, PDF serveur, seuils et écart Stripe expliqué sont déjà dans le dépôt. La recette live reste 1.0.0. Voir [09-plan](09-plan/README.md).

**Décisions écrites.** Douze ADR dans [02-architecture/decisions](02-architecture/decisions/README.md) : deux plans, un seul chemin de données, règles dans le pack, Gold reconstruit, plane propriétaire des données, tenant immuable, file et événements, code par capacité, site marketing Semforge, assistant sans chiffre, TanStack Start, v1 élargie.

Hors périmètre volontaire : LTV/CAC, SQL libre du lecteur, facturation Semforge, fusion silencieuse d’identités.

## Pile technique

| Couche         | Technologie                                 | Rôle                                                                    |
| -------------- | ------------------------------------------- | ----------------------------------------------------------------------- |
| App            | TanStack Start, React 19, TypeScript strict | Écrans, auth, routage fichier                                           |
| API app        | tRPC v11, Zod                               | Procédures typées, jamais d’appel plane depuis le navigateur            |
| Comptes        | Better Auth                                 | Sessions, organisations, 2FA, passkeys                                  |
| Base control   | PostgreSQL + Prisma 7                       | Users, orgs, membres, notifications, audit, seuils, abonnements rapport |
| Passerelle     | `lib/plane/`                                | JWT EdDSA 5 min, `planeFor`, faux plane de test                         |
| Data plane     | Python 3.12, FastAPI, uvicorn               | Extraction, packs, build, Gold, `query_metric`                          |
| Transformation | dbt Core + DuckDB                           | Staging → intermediate → Gold                                           |
| Lac            | SeaweedFS (S3)                              | Bronze Parquet, uploads, artefacts de run                               |
| Gold           | PostgreSQL plane                            | Schémas `g_<tenant>__<domain>` live / draft / prev                      |
| Worker         | `plane-worker`                              | File `SKIP LOCKED`, runs, événements signés                             |
| UI             | Tailwind 4, Shadcn / Base UI, Lucide        | Mode sombre par défaut, filets 1 px, pas d’ombre                        |
| Qualité app    | Oxlint, Oxfmt, Vitest, Playwright           | Lint, types, tests                                                      |
| Qualité plane  | pytest, ruff, recette                       | Contrats, attaque, oracle                                               |
| Atelier        | Docker Compose, Make, uv, npm               | Trois Postgres, lac, API, worker                                        |

Le billing Semforge reste désactivé dans `config/billing.config.ts`. Le site marketing Semforge est servi à `/` ; le dashboard reste derrière l’auth.

## Deux plans, une porte

```text
Navigateur
    │ session Better Auth
    ▼
Control plane  TanStack Start :3000
    │ tRPC  ·  filtre organizationId
    │ JWT EdDSA 5 min  ·  rôle plane admin|editor|reader
    ▼
Data plane  FastAPI :8080  +  worker
    │
    ├── Postgres plane :5432     connexions, définitions, Gold
    ├── SeaweedFS :3900          Bronze / uploads
    └── sources client           Postgres recette :5436, Stripe, HubSpot, CSV

Postgres control :5434           comptes, orgs, notifications, audit
```

Le navigateur ne voit jamais le JWT plane ni `PLANE_API_KEY`. Le SaaS n’a pas d’accès S3 au lac. Le plane filtre toujours par le tenant du jeton (`t` + 11 caractères `[a-z0-9]`).

Événements : le worker POST ` /api/plane/events` (signature Ed25519). Vite doit accepter `host.docker.internal`.

Détail : [vue d’ensemble](02-architecture/vue-d-ensemble.md), [frontière](02-architecture/frontiere.md), [sécurité](02-architecture/securite.md).

## Couches du control plane

```text
src/routes/                 pages fichier + API (health, plane/events, PDF, exports)
components/semforge/        écrans métier
components/ui/              primitives
trpc/routers/semforge.ts    passerelle unique vers le plane
trpc/routers/admin/         planes, usage, audit, jeton support
lib/auth/                   Better Auth
lib/plane/                  JWT, planeFor, rôles
lib/semforge/               format des montants, PDF, publication
lib/db/                     Prisma
prisma/schema.prisma        modèle control
```

Procédures : `publicProcedure`, `protectedProcedure`, `protectedAdminProcedure`, `protectedOrganizationProcedure`. Toujours filtrer les données tenant par `organizationId`.

Rôles organisation : `owner` et `admin` signent ; `integrator` construit ; `reader` lit le signé, sans Sources ni Atelier ni brouillon. Correspondance plane : admin / editor / reader. Voir [rôles](01-produit/roles.md).

Tables Semforge côté control : `Organization` (`tenantId`, `dataPlaneId`), `Member`, `DataPlane`, `Notification`, `AuditEvent`, `PlaneEvent`, `MetricThresholdRule`, `ReportSubscription`. Connexions, définitions et identités vivent dans le plane.

## Couches du data plane

```text
data-plane/src/data_plane/
  app.py           API /v1
  core.py          JWT, secrets, stockage, droits, événements
  connectors.py    catalogue par familles
  packs.py         packs publiés, SQL SELECT-only
  engine.py        extract, build, query_metric, identité, assistant
  dbt_gold.py      projet dbt jetable
  worker.py        file de runs
  cli.py           migrate, purge
data-plane/packs/saas_revenue/{1.0.0,1.1.0}/
data-plane/dbt/    socle dbt
```

Chemin unique : **sources → Bronze Parquet → dbt/DuckDB → Postgres Gold → `query_metric`**.

Schémas Gold : live `g_<tenant>__<domain>`, plus `__draft`, `__prev`, `__next`. Un build reconstruit tout, écrit `__next`, puis bascule. Signer publie le brouillon vérifié. Rollback échange live et prev.

Capacités : [03-data-plane](03-data-plane/README.md).

## Catalogue fermé des connecteurs

`GET /v1/connectors` renvoie **uniquement les implémentations enregistrées** dans `connectors.py` :

| id         | Usage dans le pack                                         |
| ---------- | ---------------------------------------------------------- |
| `postgres` | Tables applicatives (`subscription_month`, comptes, plans) |
| `stripe`   | Objets de facturation, méthode `stripe`                    |
| `hubspot`  | Sociétés CRM, matches d’identité                           |
| `csv`      | Fichier déposé, un stream                                  |

L’écran Sources n’invente pas Salesforce, BigQuery ou un entrepôt. Un nouveau connecteur exige les quatre opérations `test`, `discover`, `extract`, `preview`, puis l’entrée dans `CONNECTORS`. Voir [connecteur.md](connecteur.md).

## Setup, Build : deux lectures du même domaine

| Écran                           | Question                                                            | Contenu                                                                                      | Chiffres                                                 |
| ------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Setup · Pack**                | Quelle définition métier est publiée ?                              | Fiches `saas_revenue` 1.0.0 et 1.1.0 : entrées, colonnes, paramètres, SQL, noms de métriques | Jamais                                                   |
| **Setup · Bind / Check / Sign** | Comment _ce tenant_ applique-t-il le pack ?                         | Liaisons, paramètres, brouillon vs live, identités, signature, rollback                      | Oui, via `MetricFigure`, brouillon vs live               |
| **Build · Gold**                | Quelles métriques et quel warehouse sont lisibles après signature ? | Catalogue, schéma étoile, lignage du lot signé                                               | Métadonnées ; lecture des montants sur Revenue / Reports |

On ouvre une fiche dans Setup · Pack ; on lie, on compare et on signe dans les étapes suivantes. Build inspecte le SQL, il ne signe pas.

Pack 1.0.0 : `mrr`, `arr`, `paying_accounts`. Pack 1.1.0 ajoute mouvements, NRR/GRR, entrée `crm_company` (HubSpot). Un tenant signé reste sur sa `pack_version` jusqu’à une nouvelle signature.

## Parcours des écrans

Visible selon le rôle :

1. **Revenue** — MRR / ARR / clients payants cités, série, drill-down.
2. **Setup** — Sources, Pack, Bind, Check, Sign. Intégrateur+.
3. **Build** — Models, DAG, SQL, Gold. Intégrateur+.
4. **Activity** — fraîcheur et runs. Intégrateur+.
5. **Reports** — rapport signé, PDF, explain, reconcile, seuils.
6. **Assistant** — questions du pack, dossier de preuve, aucun montant inventé.

Le lecteur voit Revenue, Reports et Assistant.

Parcours nominal : [01-produit/parcours-nominal.md](01-produit/parcours-nominal.md).

## Données et chiffres

- Bronze : copie fidèle, colonnes sensibles hachées.
- Six paramètres signés : annuel, remise, essai, pause, impayé, change.
- `query_metric` est la seule lecture d’un montant. `explain` et `reconcile` l’appellent.
- Identité : `same` / `narrower` / `unresolved`. Jamais de fusion silencieuse.
- Montants UI : `MetricFigure`, format EUR `fr-FR`.

Oracle recette (pack de référence) : 220 comptes, 24 mois, graine `20261103`. Mars 2025 **16 536,41 €**. L’assistant « What was MRR in March? » répond mars 2026 **57 448,41 €**.

## Contrats

`contracts/plane-api.openapi.json`, vecteurs JWT et événements. `make contracts` régénère ; un écart casse la CI. Voir [06-contrats](06-contrats/README.md).

## Qualité et exploitation locale

```bash
make up              # Postgres, lac, plane-api, worker
npm run dev          # app :3000
make recette         # oracle + juges
npm run lint
npm run typecheck
```

Santé : `GET /api/health` (app), `GET /healthz` (plane).

Démarrage manuel, sans Make : [08-exploitation/demarrer-manuellement.md](08-exploitation/demarrer-manuellement.md).

Après un changement Python du plane : reconstruire ou redémarrer `plane-api`, puis relancer la recette.

Placements : `atelier` (poste), `heberge` (infra UE), `site-client` plus tard. En atelier, la 2FA n’est pas exigée pour signer. Hors atelier, owner/admin signent avec 2FA.

## Arborescence utile

```text
src/, components/, trpc/, lib/, prisma/   control plane
data-plane/                              FastAPI, worker, dbt, packs
contracts/                               OpenAPI et vecteurs
deploy/atelier/                          Compose
recette/editeur-saas/                    générateur, oracle, juges
docs/                                    documentation
graphisme/                               marque
doc_rework/                              photographie d’origine
Makefile
```

## Où lire ensuite

1. [00-cadrage](00-cadrage/README.md)
2. [01-produit](01-produit/README.md) — dont [Packs](01-produit/ecrans/packs.md) et [Domains](01-produit/ecrans/domaines.md)
3. [02-architecture](02-architecture/README.md)
4. [03-data-plane](03-data-plane/README.md) et [04-control-plane](04-control-plane/README.md)
5. [05-packs](05-packs/README.md), [pack.md](pack.md), [connecteur.md](connecteur.md)
6. [07-qualite](07-qualite/README.md), [08-exploitation](08-exploitation/README.md)
