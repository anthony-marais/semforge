# Semforge — documentation du rework

Cette documentation est la source de vérité de la reconstruction. `doc_rework/` reste la photographie d’origine. `graphisme/` reste la source des assets visuels.

## Promesse

Semforge est une plateforme data de bout en bout. Les sources disparates deviennent des lectures signées : connexion, proposition de pack, Bronze, construction, Gold, signature, puis tableau de bord, PDF, Power BI et assistant. Aujourd’hui un éditeur SaaS européen branche Postgres, Stripe, HubSpot ou un CSV. HubSpot apporte les sociétés CRM pour l’identité. Semforge calcule le MRR selon six choix écrits. Le sponsor signe. Chaque lecture cite `mrr@version`, la fraîcheur et la qualité. La recette live reste signée en `saas_revenue` 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature.

## Pile réelle

- **Control plane** : TanStack Start, React 19, tRPC, Prisma, Better Auth. Pas Next.js.
- **Data plane** : Python 3.12, FastAPI, Parquet, dbt + DuckDB, Postgres Gold, SeaweedFS.
- **Contrats** : OpenAPI, schémas JSON, vecteurs de jeton et d’événements.
- **Identité visuelle** : [01-produit/identite-visuelle.md](01-produit/identite-visuelle.md).

## Vue d’ensemble

[Structure, pile et méthodologie](structure-et-methodologie.md) — carte du dépôt, couches, Setup vs Build, catalogue connecteurs.

## Ordre de lecture

1. [00-cadrage](00-cadrage/README.md) — pourquoi, périmètre, invariants, glossaire
2. [01-produit](01-produit/README.md) — parcours, rôles, écrans, marque
3. [02-architecture](02-architecture/README.md) — plans, dépôt, ADR
4. [03-data-plane](03-data-plane/README.md) et [04-control-plane](04-control-plane/README.md)
5. [05-packs](05-packs/README.md), [pack.md](pack.md), [connecteur.md](connecteur.md) et [06-contrats](06-contrats/README.md)
6. [07-qualite](07-qualite/README.md), [08-exploitation](08-exploitation/README.md), [09-plan](09-plan/README.md)

## Conventions

- Français dans les docs, anglais dans le code et les identifiants.
- **v1** : tranches R0 à R8, périmètre élargi (atelier dbt, explain/reconcile, identité, métriques calculées, diff sémantique, dossier de preuve).
- **Aujourd’hui dans le dépôt** : HubSpot, pack `saas_revenue` 1.1.0 en brouillon, mouvements, PDF serveur, seuils, écart Stripe expliqué. La recette live reste 1.0.0.
- Chaque page dit ce qu’on construit, la preuve, et ce qui reste dehors.
