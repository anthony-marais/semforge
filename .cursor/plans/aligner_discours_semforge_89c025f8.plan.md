---
name: Aligner discours Semforge
overview: "Aligner le site, le README et les docs actuelles sur ce que la suite fait déjà : plateforme d’abord, catalogue Postgres / Stripe / HubSpot / CSV, pack saas_revenue 1.0.0 signé en recette et 1.1.0 publiable en brouillon. Aucune preuve client inventée."
todos:
  - id: marketing-copy
    content: "Mettre à jour le site FR/EN : catalogue à quatre sources, HubSpot hors « pas encore », pack 1.0.0 live / 1.1.0 brouillon, nav et About sans titre notaire"
    status: completed
  - id: readme-docs
    content: Aligner README et docs actuelles sur la plateforme, HubSpot, et les deux versions du pack, sans toucher doc_rework
    status: completed
  - id: verify-align
    content: Vérifier navigateur FR/EN, lint ciblé, typecheck et chiffres recette
    status: completed
isProject: false
---

# Aligner le discours Semforge

## Vérité à figer

Le produit tourne déjà avec :

- Catalogue fermé : Postgres, Stripe, HubSpot, CSV ([sources-panel.tsx](components/semforge/sources-panel.tsx), [connectors.py](data-plane/src/data_plane/connectors.py)).
- Pack publié `saas_revenue` **1.0.0** et **1.1.0** ([packs.py](data-plane/src/data_plane/packs.py)).
- Recette live encore signée en **1.0.0**. Le 1.1.0 s’ouvre en brouillon. Mouvements, NRR et GRR n’apparaissent en lecture live qu’après une signature 1.1.0.
- HubSpot sert les sociétés CRM et les rapprochements d’identité. Il ne change pas l’oracle MRR mars 2025 **16 536,41 €**.
- Toujours faux : autres packs, MRR signé chez un vrai client, ISO 27001 / SOC 2.

Hors scope : signature 1.1.0, nouveaux packs, commit Git, `doc_rework/`, fichiers de plan.

## 1. Site marketing

Mettre à jour le catalogue de sources partout où le site dit encore « Postgres, Stripe ou CSV » sans HubSpot, et retirer « HubSpot est v1.1 / pas encore ».

Fichiers :

- [components/marketing/visuals/platform-pipeline.tsx](components/marketing/visuals/platform-pipeline.tsx)
- [components/marketing/visuals/path-scenes.tsx](components/marketing/visuals/path-scenes.tsx) : tuile HubSpot
- [components/marketing/sections/how-it-works-section.tsx](components/marketing/sections/how-it-works-section.tsx)
- [components/marketing/sections/offer-section.tsx](components/marketing/sections/offer-section.tsx)
- [components/marketing/sections/contact-section.tsx](components/marketing/sections/contact-section.tsx)
- [components/marketing/pages/home-page.tsx](components/marketing/pages/home-page.tsx) : FAQ et question CTA
- [components/marketing/sections/home-story-sections.tsx](components/marketing/sections/home-story-sections.tsx) : HubSpot passe dans « Tourne aujourd’hui » ; « Pas encore » garde autres packs, Stripe client live, ISO/SOC 2
- [components/marketing/pages/secondary-pages.tsx](components/marketing/pages/secondary-pages.tsx) : Concepts, About, SaaS

Formules cibles :

- Sources : « Postgres, Stripe, HubSpot ou CSV. HubSpot apporte les sociétés CRM pour l’identité. Les secrets restent dans le data plane. »
- Pack : « Un pack publié : `saas_revenue`. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature. »
- About : titre plateforme, plus « notaire » comme titre principal. Garder la signature comme règle de publication.
- Nav SaaS [header-nav.ts](components/marketing/navigation/header-nav.ts) : remplacer « private notary / notaire privé » par le pack revenus SaaS, dès 490 € / mois.

Chiffres recette inchangés : 16 536,41 € / 14 193,24 € / 18 261,91 €.

## 2. README et docs actuelles

Réécrire la promesse pour qu’elle suive [docs/README.md](docs/README.md) déjà plateforme, et décrire l’état réel.

- [README.md](README.md) : plateforme, sources avec HubSpot, packs 1.0.0 et 1.1.0, recette 1.0.0.
- [docs/README.md](docs/README.md) : aujourd’hui Postgres, Stripe, HubSpot, CSV. La ligne v1.1 ne doit plus présenter HubSpot comme futur.
- [docs/structure-et-methodologie.md](docs/structure-et-methodologie.md) : promesse plateforme ; v1.1 n’ajoute plus HubSpot comme s’il n’existait pas.
- [docs/00-cadrage/perimetre.md](docs/00-cadrage/perimetre.md) et [pourquoi-reconstruire.md](docs/00-cadrage/pourquoi-reconstruire.md)
- [docs/02-architecture/decisions/adr-09-app-sans-site-marketing.md](docs/02-architecture/decisions/adr-09-app-sans-site-marketing.md)
- [docs/pack.md](docs/pack.md) et [docs/05-packs/revenus-saas/README.md](docs/05-packs/revenus-saas/README.md) : 1.1.0 publié, recette de référence 1.0.0
- [docs/09-plan/README.md](docs/09-plan/README.md) : noter que HubSpot, mouvements brouillon, PDF serveur et écart Stripe sont déjà dans le dépôt ; la recette live reste 1.0.0

Ne pas réécrire `doc_rework/` : c’est la photographie d’origine.

## 3. Vérification

- `npx oxlint` sur les fichiers touchés, `npm run typecheck`
- Navigateur : `/`, `/fr`, `/concepts`, `/about`, `/saas`, `/pricing` ; FR/EN ; desktop
- Contrôler : plus de « HubSpot arrive en v1.1 » ni « notaire privé » en nav ; catalogue à quatre sources ; recette toujours 16 536,41 € ; aucun autre pack présenté comme offre
- Pas de commit tant que vous ne le demandez pas
