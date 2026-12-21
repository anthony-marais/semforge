---
name: Semforge rework plan
overview: "Initialiser un dépôt Git local neuf, figer dans `docs/` la vision Semforge v1 élargie, appliquer le système graphique, puis reconstruire dans ce workspace TanStack Start : deux plans, MRR signé, atelier dbt, explication des chiffres, identité dès la v1."
todos:
  - id: g0-git
    content: Nouveau dépôt Git local dans ce dossier, sans remote ; le clone d'origine reste hors historique
    status: completed
  - id: d0-docs
    content: "Écrire docs/ : vision v1 élargie, pile TanStack, écrans, atelier dbt, système graphique, tranches, ADR adaptés"
    status: completed
  - id: r0-foundations
    content: "R0 : Makefile, Compose atelier, plane healthz, app health, CI, recette, oracle, tokens et favicon Semforge"
    status: completed
  - id: r1-accounts
    content: "R1 : auth, organisations, 4 rôles, tenant, JWT, passerelle plane, écrans d’auth et e-mails à la marque"
    status: completed
  - id: r2-bronze
    content: "R2 : connexions, secrets plane, runs load, Bronze Postgres/CSV"
    status: completed
  - id: r3-pack-atelier
    content: "R3 : pack saas_revenue, brouillon = oracle, atelier dbt dans Domains"
    status: completed
  - id: r4-stripe
    content: "R4 : connecteur Stripe et méthode stripe du pack"
    status: completed
  - id: r5-sign
    content: "R5 : identité, diff sémantique, signature, publication, rollback"
    status: completed
  - id: r6-read
    content: "R6 : accueil, rapports, citations, explain, reconcile, PDF à la marque"
    status: completed
  - id: r7-assistant
    content: "R7 : assistant avec dossier de preuve, PBIP, purge"
    status: completed
  - id: r8-ops
    content: "R8 : exploitation atelier/hébergé, admin, effacement, parcours complet"
    status: completed
isProject: false
---

# Plan de reconstruction Semforge

## Décisions figées pour ce chantier

- Reconstruction **dans ce workspace**, en gardant **TanStack Start + tRPC + Prisma + Better Auth**. Next.js de [doc_rework/README.md](doc_rework/README.md) est remplacé par cette pile.
- **Nouveau dépôt Git local** dans ce dossier. Le remote d'origine n'est pas réutilisé. Pas de remote tant que tu n'en demandes pas un.
- Le nouveau dépôt **garde les fichiers actuels** : base TanStack + `doc_rework/` + `graphisme/`. La reconstruction se fait par-dessus. L'historique d'origine ne suit pas.
- L’identité visuelle vient de [graphisme/systeme.md](graphisme/systeme.md) et [graphisme/brief-graphique.md](graphisme/brief-graphique.md). Elle s’applique à l’app, l’auth, les e-mails, le PDF et le favicon. Le site marketing et la bannière LinkedIn restent des assets, hors app v1.
- Périmètre **v1 élargie** : le dossier [doc_rework/](doc_rework/README.md) reste la base, plus les ajouts retenus : atelier dbt dans le SaaS, explication et réconciliation des métriques, registre d’identité dès la v1, métriques calculées et vues, diff sémantique avant signature, dossier de preuve de l’assistant.
- On s’inspire des concepts (couche sémantique, atelier dbt, ancrage, juge de mappings). On ne clone aucun dépôt externe et on ne copie pas leur code.
- Ce dépôt n’a alors ni `data-plane/`, ni `recette/`, ni l’ancien Semforge. Tout le plane et le pack s’écrivent depuis la documentation. Les juges (générateur, oracle) se recréent d’après [doc_rework/07-qualite/recette-editeur-saas.md](doc_rework/07-qualite/recette-editeur-saas.md).

## Dépôt Git neuf

État actuel au démarrage : branche `main`, fichiers non suivis `doc_rework/`, `graphisme/`, `.cursor/plans/`.

Après validation du plan, et seulement à ce moment :

1. Mettre de côté l’ancien `.git` hors du workspace (sauvegarde locale), sans toucher aux fichiers de travail.
2. `git init` dans ce dossier, branche par défaut `main`.
3. Vérifier qu’aucun remote n’est configuré.
4. Ne pas créer de commit tant que tu ne le demandes pas.
5. Ne pas pousser, ne pas ajouter de remote GitHub.

Le premier commit, quand tu le demanderas, pourra être le starter + `doc_rework/` + `graphisme/` + `docs/` de D0.

## Première livraison : la vision dans `docs/`

Avant tout code produit, écrire `docs/` comme source de vérité du rework. `doc_rework/` reste la photographie d’origine. `content/docs/` (docs marketing du starter) sort avec le site marketing.

Arborescence cible de `docs/` :

- `docs/README.md` : promesse, pile réelle, ordre de lecture
- `docs/00-cadrage/` : pourquoi, périmètre v1 élargie, invariants, glossaire
- `docs/01-produit/` : parcours, rôles, un fichier par écran, dont l’atelier dbt
- `docs/01-produit/identite-visuelle.md` : application du système [graphisme/](graphisme/systeme.md) à l’app
- `docs/02-architecture/` : vue d’ensemble, dépôt TanStack, ADR mis à jour
- `docs/03-data-plane/` : capacités, dont `build` exposé à l’atelier, `identity`, `explain`
- `docs/04-control-plane/` : modules TanStack, modèle Prisma, passerelle
- `docs/05-packs/revenus-saas/`
- `docs/06-contrats/`
- `docs/07-qualite/`
- `docs/08-exploitation/`
- `docs/09-plan/` : tranches, preuves, suivi

Chaque page dit ce qu’on construit, la preuve, et ce qui reste dehors. Un écart avec le code se corrige dans la même tranche.

## Produit à livrer

Un éditeur SaaS européen branche Postgres, Stripe ou un CSV. Semforge calcule le MRR selon six choix écrits. Le sponsor signe. Chaque lecture (écran, PDF, assistant, Power BI) cite `mrr@version`, la fraîcheur et la qualité. En plus du dossier d’origine, le sponsor voit pourquoi le chiffre est celui-là, et l’intégrateur voit le build dbt.

Parcours nominal v1 :

1. Créer l’organisation, ouvrir le tenant
2. Brancher la base applicative et Stripe
3. Voir la proposition `saas_revenue`, lier, vérifier le profil des streams
4. Construire le brouillon, ouvrir l’atelier dbt
5. Relire choix, écart vs en ligne, écart vs Stripe, identités non résolues
6. Signer
7. Lire, expliquer, exporter PDF / PBIP, demander à l’assistant

Rôles : `owner`, `admin` (signe), `integrator`, `reader`. Le `reader` ne voit ni brouillon ni atelier.

## Architecture

```mermaid
flowchart LR
  Browser[Navigateur]
  subgraph saas [ControlPlane_TanStack]
    App[TanStackStart_tRPC_BetterAuth]
    DbC[(Postgres_control)]
  end
  subgraph plane [DataPlane]
    Api[plane_api]
    Worker[plane_worker]
    DbP[(Postgres_plane_Gold)]
    Lake[(SeaweedFS_lake)]
    Model[Modele_local]
  end
  Sources[(Postgres_Stripe_CSV)]
  PBI[PowerBI]
  Browser --> App
  App --> DbC
  App -->|"HTTPS_JWT_5min"| Api
  Api --> DbP
  Api --> Lake
  Worker --> DbP
  Worker --> Lake
  Worker --> Sources
  Worker -->|"evenements_signes"| App
  PBI --> DbP
```

Invariants conservés :

- Deux plans, deux bases, une porte
- Le SaaS ne stocke ni ligne client ni secret de source
- Un chiffre sort de `query_metric` sur le Gold
- L’IA ne produit jamais un chiffre
- Règles métier dans le SQL du pack et les paramètres signés
- Gold reconstruit en entier, signature = publication du brouillon
- Un identifiant de tenant immuable

## Ce que ce dépôt devient

Racine cible :

- `src/`, `components/`, `trpc/`, `lib/`, `prisma/` : control plane TanStack
- `data-plane/` : FastAPI, worker, dbt, packs
- `contracts/` : OpenAPI, schémas, vecteurs de jeton
- `deploy/atelier/` : Compose
- `recette/editeur-saas/` : générateur, oracles, `make recette`
- `docs/` : vision et suivi
- `graphisme/` : marque, favicon, planches ; source des assets UI
- `Makefile` : `up`, `test`, `recette`, `contracts`

À retirer du starter : marketing, blog, docs publiques, leads, crédits, chat IA, billing Stripe de Semforge, stockage S3 du SaaS, contact, choose-plan.

À garder et adapter : Better Auth (org, passkey, 2FA, admin, usurpation), UI shadcn, logger, e-mails d’auth et d’invitation, layout dashboard.

## Identité visuelle

Source : [graphisme/systeme.md](graphisme/systeme.md). Les tokens actuels de [src/globals.css](src/globals.css) (neutres, graphiques orange/vert/jaune) sortent.

Règles :

- Mode sombre par défaut. Fond `#101013`, relevé `#1A1A1E`. Les cartes bleu nuit `#121426` sortent.
- Mode clair : fond `#F5F6FC`, encre `#111428`.
- Geist Sans. Wordmark Geist Medium, déjà vectorisé dans `graphisme/marque/`.
- L’éclat signe un mot, la barre signature, ou le point de surtitre. Jamais un bouton, un fond, ni un titre entier.
- Boutons pleins : ivoire sur sombre, encre sur clair. Surfaces plates, filet 1 px, rayon 8 px, pas d’ombre portée.
- Menu actif : filet gauche 3 px en signal, icône en signal. Surtitre précédé d’un point d’éclat.
- Favicon : dessin pixel de `graphisme/favicon/`, lisible à 16 px. Copier `favicon.svg`, `favicon.ico`, 16, 32, apple-touch et icon-512 dans les assets de l’app.
- Lockup dans la barre latérale et les écrans d’auth. Symbole seul sous 24 px. Sur fond sombre : `lockup-couleur-sombre.svg` ; sur fond clair : `lockup-couleur.svg`.
- Signal : `#B9A6FF` en sombre, `#3D2BFF` en clair. Focus, filet actif, icône sélectionnée.
- Texte discret sombre : `#949082` (AA), pas le `#7E7A6D` du brief.
- Graphiques : palette fermée. Les orange, vert, jaune et rose du starter sortent.
- Marque au survol : les barres changent de hauteur. Si `prefers-reduced-motion`, rester au repos.
- E-mails d’auth et d’invitation, PDF de rapport : mêmes tokens, lockup, pas d’éclat en aplat.

À poser dès R0 : tokens CSS, favicon, nom Semforge dans [config/app.config.ts](config/app.config.ts) (aujourd’hui `Acme`), thème sombre par défaut, lockup dans le shell. Chaque écran ensuite suit la planche [graphisme/planches/usage.png](graphisme/planches/usage.png) et évite [graphisme/planches/interdit.png](graphisme/planches/interdit.png). La promesse produit reste le notaire MRR de `doc_rework/` ; le brief graphique décrit l’identité, pas un élargissement de périmètre.

Prisma v1 : tables Better Auth + `Organization` (`tenantId`, `dataPlaneId`), `Member` (4 rôles), `Invitation`, `DataPlane`, `Notification`, `AuditEvent`, `PlaneEvent`. Les connexions, définitions, paires d’identité vivent dans le plane.

## Écrans

- Auth, onboarding, invitation
- `/dashboard` Accueil : indicateurs cités
- Sources : tuiles Postgres / Stripe / CSV tirées de `GET /v1/connectors`
- Domains : propositions, liaisons, définition, brouillon, **atelier dbt**, signature, historique, lignage, planification, Power BI
- Monitor : fraîcheur, runs, journaux
- Reports : `signed_mrr`, filtres, impression PDF, explication d’un chiffre
- Assistant : questions du pack, réponse citée + dossier de preuve
- Settings, Admin plateforme

### Atelier dbt (dans Domains, pas une app desktop)

Visible pour `owner`, `admin`, `integrator`. Lecture seule sur le SQL du pack.

- DAG live : streams, staging, intermediate, gold, métriques
- Nœud : SQL compilé, dépendances, durée, lignes, tests
- Tests bloquants et warnings, lignes en défaut, rejets staging
- Aperçu borné, colonnes sensibles déjà hachées
- Santé : fraîcheur, dérive de schéma vs liaison
- Impact d’un changement de liaison ou de paramètre
- Comparaison de deux builds

Hors v1 : éditeur SQL, Git, packages, terminal, écriture du pack par le client.

## Data plane

Capacités : `core`, `tenants`, `connections`, `extract`, `runs`, `packs`, `build`, `semantic`, `identity`, `assistant`, `exports`, `status`.

Chemin unique : Parquet → dbt/DuckDB → Postgres Gold.

Ajouts v1 élargie, reconstruits ici :

- `GET /v1/domains/{d}/build` : manifeste, `run_results`, DAG, tests, rejets
- `POST /v1/metrics/explain` : plan de calcul, contrôles (période, nuls, jointure, dimensions)
- `POST /v1/metrics/reconcile` : MRR signé vs calcul de confiance, ligne à ligne
- Identité : paires `same` / `narrower` / `unresolved` entre compte app et Stripe ; jamais de fusion silencieuse
- Ossie élargi : métriques calculées (`arr` = 12 × `mrr`) dans la définition signée ; vues de lecture
- Signature : diff sémantique (règles, paramètres, chiffres brouillon vs en ligne)
- Assistant : intention structurée, outils, gabarit, plus le dossier (définition, contrôles, citations)

Connecteurs v1 : Postgres, Stripe, CSV. HubSpot reste v1.1, branché sur le registre d’identité déjà posé.

## Pack `saas_revenue` 1.0.0

- Entrées `subscription_month` (`table` et `stripe`), `account`, `plan`
- Six paramètres signés
- SQL dbt écrit à la main ; seul générateur : liaison → staging
- Métriques `mrr`, `arr`, `paying_accounts`
- Rapport `signed_mrr`
- Fixtures et questions d’évaluation

## Tranches

Une tranche à la fois, chacune fermée par une preuve. R4 peut avancer avec R5.

- **D0 Docs** : écrire `docs/` (ce plan), y compris l’identité visuelle. Preuve : un lecteur peut suivre le parcours, les tranches et la marque sans ouvrir `doc_rework/` ni `graphisme/`.
- **R0 Fondations** : Makefile, Compose, plane `healthz`, app health, CI, recette + oracle, tokens Semforge, favicon, thème sombre. Preuve : `make up` sur clone neuf ; le générateur redonne l’oracle ; l’app s’ouvre en sombre avec le lockup et le favicon.
- **R1 Comptes** : auth, orgs, 4 rôles, tenant, JWT, passerelle, faux plane, écrans d’auth et e-mails au système graphique. Preuve : inscription → tenant `active`.
- **R2 Sources et Bronze** : connexions, secrets dans le plane, load, CSV. Preuve : recette étapes 1 à 4.
- **R3 Pack, brouillon, atelier** : détection vérifiée, build, `query_metric` brouillon, DAG et tests. Preuve : brouillon = oracle sur 24 mois.
- **R4 Stripe** : connecteur + méthode `stripe`. Preuve : oracle Stripe.
- **R5 Signature** : diff, identités non résolues, publication, rollback, planification. Preuve : recette 7, 8, 12.
- **R6 Lecture** : accueil, rapports, citations, explain, reconcile, PDF à la marque. Preuve : lecteur voit 16 536,41 € en mars 2025 avec citation.
- **R7 Assistant, PBIP, purge** : dossier de preuve, mode règles à 100 %. Preuve : recette 9 et 10.
- **R8 Exploitation** : install, sauvegarde, effacement, admin. Sortie visée : v1 utilisable en atelier de bout en bout.

v1.1 ensuite : HubSpot, mouvements, PDF serveur, seuils, écart Stripe expliqué.

## Qualité

- Juges d’abord : recette, oracle, suite d’attaque, suite de contrat
- `make recette` de la base vide au MRR signé
- Aucun chiffre à l’écran sans `MetricFigure` et citation
- Multi-tenant : le plane filtre par tenant du jeton ; le SaaS filtre par organisation
- Logs structurés, jamais de secret
- Chaque écran respecte la palette fermée, l’éclat rare, et les interdits de la planche graphique

## Hors v1

LTV, CAC, SQL libre du lecteur, IDE dbt auteur, site marketing dans l’app, bannière LinkedIn dans l’app, facturation Semforge, Cube / wickd / OGDA / Lean comme dépendances, site client.

## Ordre immédiat après validation

1. Initialiser le nouveau dépôt Git local, sans remote
2. Écrire `docs/` (D0)
3. Enchaîner R0 dans ce workspace, y compris tokens, favicon et thème sombre
4. Ne commencer R1 qu’une fois `make up` et l’oracle verts
