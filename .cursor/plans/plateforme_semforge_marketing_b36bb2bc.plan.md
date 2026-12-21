---
name: Plateforme Semforge marketing
overview: Réécrire le site marketing pour présenter Semforge comme une plateforme data de bout en bout, avec le pack revenus SaaS comme première activation. Les chiffres restent ceux de la recette ; rien n’est inventé (pas de packs Sales/Finance, pas de détection multi-domaines, pas de signature client).
todos:
  - id: hero-meta
    content: "Réécrire hero, meta, taglines et footer : plateforme d’abord, pack SaaS ensuite"
    status: completed
  - id: platform-pipeline
    content: Ajouter le visuel et la section processus sources → pack → Bronze → build → Gold → sorties
    status: completed
  - id: how-it-works
    content: Passer Comment ça marche au parcours Setup en 5 étapes + lecture
    status: completed
  - id: secondary-pages
    content: Élargir concepts, about (+ /fr/about), saas, offre et FAQ
    status: completed
  - id: nav-status-docs
    content: Mettre à jour nav, statut, identité visuelle et README docs
    status: completed
  - id: verify-platform
    content: Vérifier FR/EN, desktop/mobile, lint ciblé, typecheck et chiffres recette
    status: completed
isProject: false
---

# Mettre en valeur Semforge comme plateforme

## Positionnement

Semforge n’est plus vendu comme « le notaire du MRR ». La marque raconte le **processus data complet**. La signature reste la règle de publication. Le pack `saas_revenue` reste l’offre d’entrée.

Ordre de lecture :
1. Catégorie : plateforme data, sources disparates → lectures signées.
2. Processus : connexion, proposition de pack, activation, médaillon, ontologie, sorties.
3. Preuve actuelle : pack revenus SaaS, recette mars 2025 **16 536,41 €**.
4. Horizon : autres domaines plus tard, sans les présenter comme disponibles.

```mermaid
flowchart LR
  sources[Sources]
  pack[Pack propose]
  bronze[Bronze]
  build[dbt unification]
  gold[Gold plus Ossie]
  sign[Signature]
  out[Dashboard PDF PowerBI Assistant]
  sources --> pack --> bronze --> build --> gold --> sign --> out
```

## Contraintes

- TanStack Start, identité Semforge inchangée : sombre par défaut, filet 1 px, pas d’ombre, éclat sur un mot / barre / point.
- Chiffres honnêtes : **16 536,41 €** signé, Stripe **14 193,24 €**, tableur DAF **18 261,91 €**. Pas de logos empruntés, pas de signature client inventée.
- Un seul pack publié : `saas_revenue` 1.0.0 / 1.1.0. HubSpot reste v1.1.
- Médaillon réel de ce dépôt : Bronze Parquet → dbt/DuckDB (staging → intermediate → Gold) → Postgres Gold. Ne pas afficher un Silver Iceberg de l’ancien Semforge. [`docs/03-data-plane/construction.md`](docs/03-data-plane/construction.md) mentionne « Silver exporté » ; le marketing suit le chemin du [glossaire](docs/00-cadrage/glossaire.md) et de [`docs/03-data-plane/README.md`](docs/03-data-plane/README.md).
- Proposition de pack : [`proposals()`](data-plane/src/data_plane/engine.py) score les streams contre `saas_revenue` seulement. Dire « Semforge propose le pack et les liaisons », pas « tous les domaines métier ».
- Hors scope : UI dashboard, recette, nouveaux packs, billing, commit.

## 1. Hero et métadonnées

Fichiers : [`components/marketing/sections/hero-section.tsx`](components/marketing/sections/hero-section.tsx), [`components/marketing/pages/home-page.tsx`](components/marketing/pages/home-page.tsx), [`config/app.config.ts`](config/app.config.ts), [`components/marketing/navigation/footer.tsx`](components/marketing/navigation/footer.tsx).

- Titre home, FR/EN : la plateforme d’abord, le pack ensuite. Exemple FR : « De vos sources à un chiffre signé ». Éclat seulement sur « signé ».
- Lead : Semforge connecte les sources, propose le pack, construit le Gold, puis dashboard, PDF, Power BI et assistant lisent la même version. Aujourd’hui : pack revenus SaaS, dès 490 € / mois.
- Badge : plateforme data · partenaires de conception ouverts.
- `HOME_META`, `appConfig.tagline` / `description`, tagline footer FR : sortir de « Un seul MRR signé pour les éditeurs SaaS ».
- Visuel hero : garder [`HeroCycle`](components/marketing/visuals/hero-cycle.tsx) comme preuve du pack, légendé recette. SSR et `prefers-reduced-motion` restent sur l’état signé.

## 2. Section processus plateforme

Nouveau visuel [`components/marketing/visuals/platform-pipeline.tsx`](components/marketing/visuals/platform-pipeline.tsx), section home après le problème ou juste après le hero dans [`home-page.tsx`](components/marketing/pages/home-page.tsx). Ancre `#platform`.

Six étapes, copy FR/EN, style [`SignedFlow`](components/marketing/visuals/signed-flow.tsx) :
- Sources : Postgres, Stripe, CSV ; HubSpot nommé v1.1.
- Pack : `saas_revenue` proposé depuis les streams, liaisons scorées, activation humaine.
- Bronze : copie brute Parquet, secrets dans le data plane.
- Construction : dbt unifie les sources, tests bloquants.
- Gold + Ossie : schéma étoile, métriques, signature publie.
- Sorties : dashboard, PDF, PBIP Power BI, assistant. Aucune ne recalcule.

Garder ensuite les preuves pack déjà en place : choix signés, reconcile, board, canaux, assistant. Recette inchangée.

## 3. Comment ça marche

[`components/marketing/sections/how-it-works-section.tsx`](components/marketing/sections/how-it-works-section.tsx) et [`path-scenes.tsx`](components/marketing/visuals/path-scenes.tsx) / [`path-stepper.tsx`](components/marketing/visuals/path-stepper.tsx).

Passer de 3 étapes « Stripe → MRR signé » à 5 étapes Setup réel ([`docs/01-produit/parcours-nominal.md`](docs/01-produit/parcours-nominal.md)) : Sources, Pack, Bind, Check, Sign, puis lecture. Les scènes visuelles suivent ces étapes. Conserver `#path`.

## 4. Pages secondaires

Fichier principal : [`components/marketing/pages/secondary-pages.tsx`](components/marketing/pages/secondary-pages.tsx).

- [`ConceptsPage`](components/marketing/pages/secondary-pages.tsx) : élargir le vocabulaire (source, pack, Bronze, build, Gold, Ossie, signature, citation, identité, Power BI). Garder le flux et le bloc Power BI. [`SignedFlow`](components/marketing/visuals/signed-flow.tsx) peut réutiliser le pipeline plateforme.
- [`AboutPage`](components/marketing/pages/secondary-pages.tsx) : « notaire de la donnée métier », plateforme bout en bout, pack SaaS aujourd’hui, limites inchangées. Ajouter `/fr/about` (route + [`TRANSLATED_PATHS`](lib/marketing/i18n.ts) + sitemap + test e2e).
- [`SaasPage`](components/marketing/pages/secondary-pages.tsx) : rester la page ICP MRR, avec une phrase qui replace le pack dans la plateforme.
- Pricing / offre : [`offer-section.tsx`](components/marketing/sections/offer-section.tsx) reste « pack SaaS d’abord », en précisant que l’unité vendue est un domaine activé.
- FAQ home : ajouter « Semforge est-il seulement un outil MRR ? » — non, plateforme ; aujourd’hui un pack.

## 5. Navigation, statut, docs marque

- [`header-nav.ts`](components/marketing/navigation/header-nav.ts) : « Comment ça marche » décrit le processus plateforme ; ajouter l’entrée `#platform`. CTA « Parler de votre MRR » peut devenir « Parler de vos sources » ou rester MRR sur les pages SaaS — choisir « Parler de votre projet » sur la home, garder le MRR sur `/saas` et `/pricing`.
- [`StatusSection`](components/marketing/sections/home-story-sections.tsx) : « Tourne aujourd’hui » cite connexion, proposition de pack, Bronze, build, Gold signé, lectures citées. « Pas encore » : autres packs, HubSpot v1.1, MRR client live.
- Mettre à jour la phrase de promesse dans [`docs/01-produit/identite-visuelle.md`](docs/01-produit/identite-visuelle.md) et [`docs/README.md`](docs/README.md) pour qu’elles ne contredisent plus le site. Pas de refonte docs produit.

## Vérification

- `npx oxlint` sur les fichiers touchés, `npm run typecheck`.
- Navigateur : `/`, `/fr`, `/concepts`, `/about`, `/fr/about`, `/saas`, `/pricing` ; desktop + mobile ; clair + sombre.
- Contrôler : hero plateforme, pipeline, stepper, footer, chiffres recette toujours 16 536,41 € / 18 261,91 €, aucune mention de packs Sales/Finance comme offre.
