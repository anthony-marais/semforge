---
name: Pousser Semforge max
overview: "Finir chaque écran Semforge après la refonte ergonomie : cassures visuelles, cockpit lecteur, atelier d’identités, Sources/Activity, Bind/Sign, Build, brouillon pack 1.1.0, rôles. Live reste 1.0.0 tant qu’on ne signe pas."
todos:
  - id: visual-fixes
    content: Corriger wrap ARR, titre Paying accounts, titres Reports MRR/ARR/Paying accounts
    status: completed
  - id: reader-cockpit
    content: Revenue variation + clic mois, Reports Explain/Stripe/PDF, Assistant dossier et liens
    status: completed
  - id: identity-check
    content: Atelier d’identités sur Setup Check, libellés humains, compare sans brouillon
    status: completed
  - id: sources-activity
    content: Fraîcheur alignée, rename dialogue, catalogue replié, Activity runs et planning
    status: completed
  - id: bind-sign
    content: Bind lisible avec aperçu, Sign cérémonie, actions brouillon seulement si draft
    status: completed
  - id: build-inspect
    content: Modèle → SQL, health live vs draft, Gold repliable
    status: completed
  - id: pack-110-draft
    content: Use this pack 1.1.0 ouvre un brouillon packVersion, live reste 1.0.0
    status: completed
  - id: roles-docs-verify
    content: Settings 2FA, lecteur, docs écrans, navigateur, tsc et oxlint
    status: completed
isProject: false
---

# Plan : pousser Semforge au maximum

## Décisions figées

- UI en anglais. Docs produit en français.
- Chiffres uniquement via `query_metric` / explain / reconcile. Recette inchangée : mars 2025 `16536.41`, « What was MRR in March? » = mars 2026, `generate.py` et `expected_mrr.json` intacts.
- Signature, 2FA, rôles (`canIntegrate` / `canSign`) inchangés. Rien publié sans signature.
- Live Atelier Recette reste pack **1.0.0**. Le 1.1.0 s’ouvre en **brouillon** seulement. Pas de signature 1.1.0 dans ce chantier.
- Identité : `same` / `narrower` / `unresolved`, jamais de fusion silencieuse.
- Ne pas fusionner Revenue et Reports, Assistant, Build et Sign, ni l’admin plateforme.
- Hors scope : LTV/CAC, SQL libre lecteur, UI française, marketing, billing Semforge, nouveaux connecteurs, GitHub.
- Ne pas éditer les fichiers de plan. Ne pas committer.

## Lot 1 — Cassures visibles

Fichiers : [`components/semforge/metric-figure.tsx`](components/semforge/metric-figure.tsx), [`components/semforge/home-panel.tsx`](components/semforge/home-panel.tsx), [`components/semforge/reports-panel.tsx`](components/semforge/reports-panel.tsx).

- `MetricFigure` : `whitespace-nowrap` + `tabular-nums` pour que `764 359,08 €` tienne sur une ligne.
- Revenue : titre Paying accounts sans troncature (`Paying accounts · 2026-10`).
- Reports : titres humains `MRR`, `ARR`, `Paying accounts` au lieu de `mrr` / `arr` / `paying_accounts`.

## Lot 2 — Cockpit lecteur

**Revenue** ([`home-panel.tsx`](components/semforge/home-panel.tsx))
- Variation vs mois précédent, calculée sur les deux dernières lignes déjà renvoyées par `queryMetric`.
- Clic d’un point du graphe ouvre `/dashboard/reports?from=YYYY-MM&to=YYYY-MM`.
- Carte définition : pack signé, paramètres si présents, hash copiable, lien Sign ou lecture.
- Mouvements New / Expansion / Churn / NRR uniquement si le pack **signé** expose ces métriques. Aujourd’hui 1.0.0 : ne rien inventer.

**Reports** ([`reports-panel.tsx`](components/semforge/reports-panel.tsx))
- Explain : phrase d’atelier (comptés / inactifs) puis le plan technique.
- Stripe à 0 avec connexion : bouton **Load Stripe streams** vers `/dashboard/setup?step=sources`. Moteur `stripe_gap` inchangé.
- Retirer Print. Download PDF reste l’export principal.
- Query `from`/`to` restent prioritaires.

**Assistant** ([`assistant-panel.tsx`](components/semforge/assistant-panel.tsx))
- Dossier de preuve déjà structuré avant Ask.
- Après réponse : lien Reports du mois cité + hash signé.
- Refus : lister les métriques signées. Garder exactement `What was MRR in March?`.

## Lot 3 — Setup Check : identités

Fichier : [`components/semforge/domains-panel.tsx`](components/semforge/domains-panel.tsx) section `check`.

- Transformer les 19 paires en file de travail : recherche, filtre, noms, décision.
- Libellés : Same account / Narrower / Still open. Les valeurs API restent `same` / `narrower` / `unresolved`.
- Si pas de brouillon : « Signed, nothing to compare », live octobre `63 696,59 €`.
- Résumé tests / fingerprint + lien Build.

Les 4 cartes Pack / Live / Bindings / Identities restent en tête de Setup, plus compactes.

## Lot 4 — Sources et Activity

**Sources** ([`sources-panel.tsx`](components/semforge/sources-panel.tsx))
- Afficher `last_test` et `last_load_at` réels. Un Test réussi met à jour la carte.
- Rename via dialogue, plus `window.prompt`. Discover / Load primaires ; Test / Rename / Delete dans un menu.
- Catalogue replié dès qu’une connexion existe.
- Discover : aperçu 5 lignes, colonnes sensibles déjà cochées.

**Activity** ([`monitor-panel.tsx`](components/semforge/monitor-panel.tsx))
- Tableau fraîcheur aligné sur Sources.
- Runs : statut, durée, erreur, retry, logs horodatés Paris.
- Planning : état enabled/disabled. [`trpc/routers/semforge.ts`](trpc/routers/semforge.ts) n’a qu’une mutation `schedule` : lire le domaine (`domains` / définition) pour afficher la cadence actuelle, sans changer le plane si l’info est déjà là.

## Lot 5 — Bind et Sign

**Bind** ([`domains-panel.tsx`](components/semforge/domains-panel.tsx) section `bind`)
- Libellé humain à côté du nom canonique (`is_active`, `unit_price_cents`).
- Surligner seulement les colonnes non mappées. Mapping proposé déjà prérempli.
- Aperçu 5 lignes du stream lié.
- Paramètres : une phrase d’effet sous chaque option.

**Sign** (section `sign`)
- Hash complet, 2FA, historique en tableau version / statut / hash.
- Cacher Save draft / Build draft s’il n’y a pas de brouillon. Rollback secondaire.
- Après signature : lien Revenue.

Stepper Setup : marquer l’étape courante ; pas de faux « done » si 19 identités restent ouvertes.

## Lot 6 — Build

Fichiers : [`atelier-panel.tsx`](components/semforge/atelier-panel.tsx), [`build-panel.tsx`](components/semforge/build-panel.tsx), [`catalog-panel.tsx`](components/semforge/catalog-panel.tsx).

- Clic d’un modèle (Models ou DAG) ouvre `/dashboard/build?tab=sql` et sélectionne ce nœud. Search `tab` + `node` optionnel.
- SQL : ne plus afficher `Rows: —` / `Select a model` par défaut ; sélectionner le premier nœud gold ou le `node` d’URL.
- Health : « Live signed » / « Draft open », fingerprint same ou different, phrase lisible.
- Gold : tables repliables. Preview bornée inchangée.

## Lot 7 — Pack 1.1.0 en brouillon

Le plane accepte déjà `pack_version` dans `PUT /v1/domains/{domain}/definition` ([`data-plane/src/data_plane/app.py`](data-plane/src/data_plane/app.py)). Le tRPC [`saveDefinition`](trpc/routers/semforge.ts) ne le transmet pas encore.

- Étendre `saveDefinition` avec `packVersion` optionnel. Pas de changement de recette ni de pack YAML.
- [`packs-panel.tsx`](components/semforge/packs-panel.tsx) : badge Signed 1.0.0 / Available 1.1.0. « Use this pack » sur 1.1.0 crée un brouillon `pack_version=1.1.0`, puis ouvre Bind. Live inchangé.
- Fiche 1.1.0 : inputs, paramètres, métriques mouvements / NRR / GRR, sans montant.
- Revenue et Reports n’affichent les mouvements live qu’après une signature ultérieure, hors de ce plan.

## Lot 8 — Rôles, réglages, tenue

- Settings : bandeau 2FA pour signer ([`two-factor-sign-hint.tsx`](components/semforge/two-factor-sign-hint.tsx), [`dashboard.settings.tsx`](src/routes/dashboard.settings.tsx)).
- Organization : qui peut signer / intégrer / lire ; Delete organization vs Erase tenant déjà expliqués, les garder distincts.
- États vides / erreur / plane down : une phrase + action suivante sur Revenue, Setup, Reports, Assistant.
- Mobile : KPI empilés, stepper Setup scrollable.
- Vérifier le menu lecteur : Revenue, Reports, Assistant, définition signée. Pas Setup / Build / Activity. Si aucun compte reader n’existe, en inviter un sur Atelier Recette pour la vérif navigateur, sans changer la recette plane.

## Docs

Mettre à jour [`docs/01-produit/ecrans/accueil.md`](docs/01-produit/ecrans/accueil.md), [`setup.md`](docs/01-produit/ecrans/setup.md), [`sources.md`](docs/01-produit/ecrans/sources.md), [`packs.md`](docs/01-produit/ecrans/packs.md), [`domaines.md`](docs/01-produit/ecrans/domaines.md), [`atelier-dbt.md`](docs/01-produit/ecrans/atelier-dbt.md), [`surveillance.md`](docs/01-produit/ecrans/surveillance.md), [`rapports.md`](docs/01-produit/ecrans/rapports.md), [`assistant.md`](docs/01-produit/ecrans/assistant.md), [`reglages.md`](docs/01-produit/ecrans/reglages.md), [`parcours-nominal.md`](docs/01-produit/parcours-nominal.md).

## Vérification

- Navigateur, Alex Martin / Atelier Recette : Revenue octobre `63 696,59 €` et ARR sur une ligne ; Reports mars 2025 `16 536,41 €` via query ; Assistant `What was MRR in March?` = mars 2026 ; Setup Check 19 identités ; Build SQL avec nœud sélectionné ; Activity fraîcheur ; brouillon 1.1.0 sans changer le live 1.0.0.
- Menu lecteur si un compte reader est disponible.
- `npx tsc --noEmit` et `npx oxlint` sur les fichiers touchés.
- `make recette` seulement si un fichier plane ou pack est modifié. Ce plan reste UI + tRPC `packVersion` + docs.
