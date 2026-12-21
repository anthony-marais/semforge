---
name: Marketing visuals pass
overview: "Enchaîner les six améliorations marketing : explorateur des choix signés, captures réelles si un tenant signé existe, visuels pricing/concepts, légal FR, cycle du hero, et home plus courte. Tous les chiffres restent ceux de la recette."
todos:
  - id: choice-explorer
    content: Ajouter l’explorateur des six choix avec les totaux recette 16 536,41 € / 18 261,91 €
    status: completed
  - id: real-screenshots
    content: Capturer le dashboard signé si disponible, sinon conserver les maquettes légendées
    status: completed
  - id: pricing-concepts
    content: Ajouter les visuels produit sur /pricing et /concepts
    status: completed
  - id: legal-fr
    content: Publier privacy/terms/cookies en français sous /fr/legal et mettre à jour i18n, sitemap, tests
    status: completed
  - id: hero-cycle
    content: Animer le hero (désaccord → signature → signé) avec état SSR et reduced-motion
    status: completed
  - id: shorten-home
    content: Retirer les grilles texte redondantes sous les visuels de la home
    status: completed
  - id: verify
    content: Vérifier FR/EN, desktop/mobile, lint ciblé et typecheck
    status: completed
isProject: false
---

# Passage marketing : visuels, choix signés, légal FR

## Contraintes

- Rester sur TanStack Start, sans copier le code Next.js de control-plane.
- Identité Semforge : sombre par défaut, filet 1 px, pas d’ombre, éclat seulement sur un mot / barre / point.
- Chiffres honnêtes : recette mars 2025, **16 536,41 €** signé, Stripe **14 193,24 €**, tableur DAF **18 261,91 €**. Pas de logos empruntés, pas de signature client inventée.
- HubSpot reste v1.1.

## 1. Explorateur des six choix

Ajouter une section home après « Comment ça marche », composant client [`components/marketing/visuals/choice-explorer.tsx`](components/marketing/visuals/choice-explorer.tsx).

Deux définitions déjà prouvées par la recette ([`recette/editeur-saas/run.py`](recette/editeur-saas/run.py), [`generate.py`](recette/editeur-saas/generate.py)) :

- Défauts signés → **16 536,41 €**
- Choix tableur DAF → **18 261,91 €**

L’UI bascule entre ces deux jeux complets et affiche les six paramètres. Les deltas euro par choix isolé ne sont **pas** inventés : on n’affiche un chiffre intermédiaire que s’il est recalculé hors runtime marketing à partir de `counted_mrr` / `oracle_month` dans [`recette/editeur-saas/generate.py`](recette/editeur-saas/generate.py), sans modifier l’oracle. Sinon, seulement les deux totaux recette.

Copy FR/EN, légende « jeu de recette synthétique ».

## 2. Captures réelles du dashboard

Pendant l’implémentation, ouvrir `/dashboard` et `/dashboard/reports?from=2025-03&to=2025-03`.

- Si une session + tenant signé montrent **16 536,41 €**, capturer accueil, rapport, assistant, et remplacer les maquettes hero / board / assistant par ces images (`next/image` non applicable : utiliser `<img>` ou le composant image déjà utilisé dans le repo).
- Sinon, garder les maquettes actuelles, toujours légendées comme synthétiques. Ne pas fabriquer de fausse capture.

## 3. Visuels `/pricing` et `/concepts`

- [`PricingPage`](components/marketing/pages/secondary-pages.tsx) : ajouter [`BoardReportVisual`](components/marketing/visuals/board-report.tsx) sous le hero, avant l’offre.
- [`ConceptsPage`](components/marketing/pages/secondary-pages.tsx) : ajouter un schéma pack → signature → Gold → citation, en réutilisant [`TwoPlanes`](components/marketing/visuals/two-planes.tsx) ou un flux statique du même style que [`PathScene`](components/marketing/visuals/path-scenes.tsx). Conserver le bloc Power BI.

## 4. Pages légales en français

Aujourd’hui [`TRANSLATED_PATHS`](lib/marketing/i18n.ts) n’inclut pas `/legal/*`, donc `/fr/legal/privacy` est 404 et le footer FR retombe sur l’anglais.

- Ajouter `content/legal/fr/privacy.mdx`, `terms.mdx`, `cookies.mdx` (traduction des documents de travail actuels).
- Étendre la collection ou le loader dans [`lib/marketing/legal/pages.ts`](lib/marketing/legal/pages.ts) et [`content-collections.ts`](content-collections.ts).
- Route [`src/routes/_marketing.fr.legal.$slug.tsx`](src/routes/_marketing.fr.legal.$slug.tsx).
- Ajouter `/legal/privacy|terms|cookies` à `TRANSLATED_PATHS`.
- Sitemap : URLs `/fr/legal/...`.
- [`MarketingLegalPage`](src/components/marketing-legal-page.tsx) : libellé Legal / Mentions selon la locale.
- Tests [`tests/e2e/public-routes.spec.ts`](tests/e2e/public-routes.spec.ts) : `/fr/legal/privacy` etc. en 200.

`/fr` est déjà un préfixe marketing dans [`src/request-policy.ts`](src/request-policy.ts).

## 5. Cycle animé du hero

Sur [`components/marketing/sections/hero-section.tsx`](components/marketing/sections/hero-section.tsx) et [`SignedConsole`](components/marketing/visuals/signed-console.tsx) :

- SSR et `prefers-reduced-motion` : état signé actuel.
- Sinon, boucle courte : trois sources en désaccord → signature → console signée.
- `motion` est déjà une dépendance. Pas de dégradé sur tout le titre ; l’éclat reste sur « signed — » / « signé — ».

## 6. Raccourcir la home

Dans [`components/marketing/pages/home-page.tsx`](components/marketing/pages/home-page.tsx) et [`product-sections.tsx`](components/marketing/sections/product-sections.tsx) :

- Retirer les grilles `hideHead` sous Reconcile, Channels et Assistant : le visuel porte déjà l’explication.
- Garder problème, segments, statut, placement, offre, FAQ, CTA.
- Conserver les ancres `#product`, `#channels`, `#assistant`.

## Vérification

- `npx oxlint` sur les fichiers touchés, `npm run typecheck`.
- Navigateur : `/`, `/fr`, `/pricing`, `/concepts`, `/fr/legal/privacy`, desktop + mobile, clair + sombre.
- Parcours : explorateur de choix, cycle hero, footer FR vers le légal français.