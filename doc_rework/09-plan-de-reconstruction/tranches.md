# Tranches

Treize tranches, de la fondation à la v1.1 ([carte](README.md#carte)). Chacune dit ce qu'elle livre de chaque côté, la preuve qui la ferme, les tests de l'ancien dépôt qu'elle porte ([liste complète](correspondance.md#tests)), ce qu'elle tranche, sa taille relative et ce dont elle dépend. Les numéros d'étape renvoient à `make recette` ([recette](../07-qualite/recette-editeur-saas.md#make-recette)).

## R0 — Fondations et juges

Le nouveau dépôt sait dire si l'app est juste avant d'avoir une fonctionnalité.

- **Dépôt** : la racine de [dépôt et arborescence](../02-architecture/depot-et-arborescence.md), le `Makefile`, les hooks de pré-commit, ce dossier copié en `docs/`, les règles des agents ; les ADR 01 à 10 acceptés.
- **Atelier** : `deploy/atelier/compose.yml` et `atelier.env` ; `make up` démarre les deux Postgres, SeaweedFS, `plane-api`, `plane-worker` et l'app, encore vides ([atelier local](../08-exploitation/atelier-local.md)).
- **Plane** : `core/` (configuration et contrôles de placement, erreurs, identifiants, trace et journaux JSON, base, stockage) ; `GET /healthz` ; `plane-admin migrate` et `check` ; migration `0001_init.sql` (schéma `plane`, rôles des processus) ; contrats import-linter.
- **App** : Next.js, Prisma, `server/env.ts`, `server/log.ts`, mise en page vide, `messages/en.json` et `fr.json`, route `api/health`.
- **Contrats** : `make contracts` (OpenAPI vers types TypeScript), schémas JSON, vecteurs du jeton et des événements signés avec la clé de test ([contrats](../06-contrats/README.md)).
- **Juges** : `recette/editeur-saas/` repris (générateur, oracle, base sur le port 5436) avec l'étape 13, le tableau mois par mois ; squelettes de la suite d'attaque et de la suite de contrat ; `ci.yml` et sa tâche `gate`, seule exigée par la protection de branche ([CI](../07-qualite/ci.md)).

**Preuve** : sur un clone neuf, `make up` puis `GET /healthz` répond `ok` ; le générateur redonne `expected_mrr.json` à l'octet ; une PR qui casse le lint ou laisse un contrat non régénéré est refusée par `gate`.

**Tests portés** : `test_placement`, `test_deploy_checks`, `test_object_storage_fake` ; `test_no_infra_imports` devient les contrats import-linter.

**Taille** M · **Dépend de** rien.

## R1 — Comptes, organisations, tenant

Une personne crée son compte et son organisation ; le plane ouvre un tenant isolé et n'obéit qu'au jeton.

- **App** : inscription, vérification du courriel, connexion, passkey, 2FA, mot de passe oublié ; organisations, membres, invitations, quatre rôles ; onboarding qui crée l'organisation et ouvre le tenant ; Réglages (profil, organisation, membres) ; passerelle `server/plane/` (jeton EdDSA, adaptateur HTTP, faux plane, codes d'erreur) ; audit ([auth et organisations](../04-control-plane/modules/auth-et-organisations.md), [passerelle](../04-control-plane/passerelle-plane.md)).
- **Plane** : vérification du jeton par les clés publiques, matrice des droits, `tenants/` (`POST` et `GET /v1/tenant`), garde de préfixe du lac, rôles Gold du tenant créés par `plane.open_tenant_roles` ([base du plane](../03-data-plane/stockage/base-plane.md)).
- **Atelier** : `npm run seed:atelier` enregistre le plane de l'atelier ; `recette/editeur-saas/token.py` signe un jeton de test.
- **Recette** : étape 2.

**Preuve** : parcours Playwright inscription → organisation → tenant `active` ; les vecteurs du jeton passent des deux côtés ; premiers cas de la suite d'attaque (jeton, tenant étranger) et de la suite de contrat (tenant), contre le faux plane et le vrai.

**Tests portés** : `test_jwt_attack`, `test_tenant_isolation`, `test_policy`, `test_object_prefix` ; l'ouverture du tenant de `test_usecases_open_submit`. Côté app : authentification, organisations et membres, passerelle, audit.

**Taille** M · **Dépend de** R0.

## R2 — Connexions, runs et Bronze

L'intégrateur branche la base applicative ou dépose un CSV ; le plane charge un Bronze fidèle, sans qu'un secret ne sorte.

- **Plane** : `connections/` (création, secret chiffré, test, découverte, streams : sélection, mode, colonnes sensibles) et la règle des adresses sortantes ; `runs/` (file Postgres, worker, battement de cœur, reprise, annulation, idempotence, journaux, compteurs d'usage) ; `extract/` (connecteurs Postgres et CSV par dlt, Parquet, manifeste, porte, hachage des colonnes sensibles) ; `POST /v1/uploads` ; outbox et événement signé `run.failed` ; `GET /v1/status` pour les connexions et les runs ([extraction](../03-data-plane/extraction/README.md), [runs](../03-data-plane/runs/README.md)).
- **App** : écran Sources (tuiles et formulaire tirés de `GET /v1/connectors`, test, découverte, streams, aperçu) ; écran Monitor (runs, journaux, relance) ; route `api/plane/events`, table `PlaneEvent`, notification interne d'un échec ([sources](../01-produit/ecrans/sources.md), [surveillance](../01-produit/ecrans/surveillance.md)).
- **Recette** : étapes 3 et 4.

**Preuve** : étapes 1 à 4 de `make recette` ; suite d'attaque des connexions sortantes, des secrets et des événements.

**Tests portés** : `test_bronze_gate`, `test_bronze_s3`, `test_ingest_sql`, `test_plane_meta_worker`, `test_sql_idempotence`, `test_blocking_and_types` ; réécrits : `test_plane_api`, `test_usecases_get_run`, `test_usecases_domain`, le dépôt CSV de `test_usecases_open_submit`. Côté app : codes d'erreur et messages d'échec ; `host-guard` devient la règle des adresses du plane.

**Taille** L · **Dépend de** R1.

## R3 — Pack `saas_revenue` et brouillon

Semforge propose « Revenus SaaS », l'intégrateur lie l'entrée, et le MRR du brouillon égale l'oracle chaque mois, avec des règles écrites dans le pack.

- **Pack** : `saas_revenue` 1.0.0, pas encore publié : `pack.yaml`, entrées `subscription_month` (méthode `table`), `account` et `plan`, six paramètres, modèles SQL, tests, métriques Ossie, rapport `signed_mrr`, questions d'évaluation, fixtures ([pack](../05-packs/revenus-saas/README.md)).
- **Plane** : `packs/` (registre et `RELEASED`, détection par signatures, activation, liaisons et leur validation) ; `build/` (projet dbt jetable, DuckDB, staging tiré de la liaison, Silver et rejets exportés, tests bloquants, schéma `__draft`) ; `semantic/` (lecture Ossie, moteur, `query_metric` sur le brouillon, brouillon de définition et son empreinte).
- **App** : écran Domains (propositions, activation, liaisons, paramètres, état et chiffres du brouillon) ([domaines](../01-produit/ecrans/domaines.md)).
- **Recette** : étapes 5 et 6, la comparaison de l'étape 7, étape 11.

**Preuve** : brouillon égal à `expected_mrr.json` au centime sur les 24 mois ; deux builds de la même définition donnent les mêmes empreintes ; un pack de test minimal passe par le même chemin sans une ligne de code qui lui soit propre.

**Tests portés** : `test_saas_mrr`, `test_dbt_build`, `test_build_run`, `test_domain_build_queue`, `test_blocking_generic`, `test_model_types`, `test_detect_corpus`, `test_detect_score`, `test_signature_bindings`, `test_metric_engine_r11`, `test_metric_currency`, `test_semantic_ossie` ; réécrits : `test_mapping`, `test_mapping_missing_column_code`, `test_build_domain`, `test_phantom_domain` (le pack de test minimal). Côté app : écran Domains réécrit (sélection, regroupement, classement venu du plane).

**Taille** L · **Dépend de** R2.

## R4 — Stripe

La même définition, calculée depuis Stripe, égale son propre oracle.

- **Plane** : connecteur Stripe (dlt `rest_api`, clé restreinte en lecture).
- **Pack** : méthode `stripe` de l'entrée `subscription_month` ([calcul du MRR](../05-packs/revenus-saas/calcul-du-mrr.md)).
- **App** : tuile Stripe dans Sources ; choix de la méthode dans Domains.
- **Recette** : le générateur écrit `expected_mrr_stripe.json` à partir des objets Stripe qu'il émet ; `expected_mrr.json` ne bouge pas.

**Preuve** : brouillon par la méthode `stripe` égal à `expected_mrr_stripe.json` chaque mois.

**Tests portés** : `test_ingest_stripe`.

**Taille** M · **Dépend de** R3. Peut avancer en même temps que R5.

## R5 — Signature, publication, planification

Le sponsor signe ; le brouillon vérifié devient le Gold en ligne, et on sait revenir en arrière.

- **Plane** : signature (empreinte, brouillon construit et vert, refus sous usurpation), publication par bascule de schémas, versions, `__prev` et retour arrière, planificateur (rafraîchissement quotidien, run `refresh`), fraîcheur ; événements `build.published`, `definition.signed`, `domain.rolled_back`, `freshness.late` ([publication](../03-data-plane/construction/publication-gold.md), [signature](../03-data-plane/semantique/definition-et-signature.md)).
- **App** : écran de signature (owner ou admin, 2FA active), historique des versions, retour arrière, planification, notifications internes de ces événements ([domaines et signature](../04-control-plane/modules/domaines-et-signature.md)).
- **Pack** : colonne `billing_anchor_month` de l'entrée `subscription_month`, qui rend possible l'option `full_in_billing_month` du paramètre `annual_normalization` ; 1.0.0 publiée dans `RELEASED`.
- **Recette** : signature de l'étape 7 ; étape 8 (lecture en ligne) ; étape 12 (choix du CFO égaux à `cfo_sheet_mrr`).

**Preuve** : étapes 7, 8 et 12 ; un retour arrière rend le lot précédent sans reconstruction ; une signature sous usurpation est refusée.

**Tests portés** : `test_gold_rollback`. Côté app : audit de la signature.

**À trancher** : la colonne d'ancrage de facturation du générateur ([choix du CFO](../05-packs/revenus-saas/choix-signes.md#les-choix-du-cfo)).

**Taille** L · **Dépend de** R3.

## R6 — Lecture

Un lecteur voit le MRR signé, cité, filtré, imprimable. La nouvelle app remplace l'ancienne pour la démo.

- **Plane** : catalogue des métriques (`GET /v1/metrics`), rapports (`GET /v1/reports`, `POST /v1/reports/{id}/data`), lignage d'un domaine.
- **App** : Accueil (indicateurs), Rapports (rapport `signed_mrr`, filtres période et plan), page d'impression pour le PDF, `MetricFigure` et citations sur tous les écrans, lignage dans Domains ([accueil](../01-produit/ecrans/accueil.md), [rapports](../01-produit/ecrans/rapports.md)).

**Preuve** : parcours Playwright du lecteur : l'indicateur MRR de mars 2025 vaut 16 536,41 € avec sa citation ; un `reader` ne voit ni brouillon ni écran technique ; la page d'impression montre les mêmes valeurs que la page du rapport.

**Tests portés** : réécrits : `test_usecases_metrics`, `test_lineage_graph`. Côté app : formatage des montants, rapports des packs ; `report-pdf` devient le test de la page d'impression.

**Taille** M · **Dépend de** R5.

## R7 — Assistant, Power BI, purge

L'assistant répond en citant, Power BI s'ouvre sur le Gold signé, et le lac garde sa taille.

- **Plane** : assistant (mode règles, modèle local, outils, composition, refus et fausses prémisses) ; PBIP ; identifiants Power BI (rôle `g_<tenant>_bi`, groupe `bi_readers`) ; purge de chaque nuit ([assistant](../03-data-plane/assistant/README.md), [PBIP](../03-data-plane/exports/pbip.md)).
- **App** : écran Assistant avec les questions proposées par le pack ; téléchargement du PBIP par la route `api/exports/pbip` ; demande d'identifiants Power BI.
- **Recette** : étapes 9 et 10.

**Preuve** : étapes 9 et 10 ; `make eval-assistant` à 100 % en mode règles ; la purge ne touche aucune extraction épinglée par un lot `live` ou `prev`.

**Tests portés** : `test_assistant_mrr`, `test_pbip` ; réécrit : `test_purge_source`.

**À trancher** : combien de temps la purge garde les extractions de fin de mois ([effacer moins qu'un tenant](../08-exploitation/sauvegarde-et-effacement.md#effacer-moins-quun-tenant)).

**Taille** M · **Dépend de** R6.

## R8 — Exploitation et mise en ligne

Un client pilote sur des machines en UE, avec sauvegarde, effacement, alertes et support.

- **Plane** : effacement du tenant (`DELETE /v1/tenant`) ; `GET /v1/usage` ; `plane-admin` complet (`backup`, `restore`, `drill-restore`, `replay-erasures`, `rotate-secrets`, `render-install`, `trace`) ; contrôles d'exploitation du worker ([exploitation](../08-exploitation/README.md)).
- **App** : courriels de notification avec anti-bruit et préférences ; suppression de l'organisation ; admin plateforme (utilisateurs, organisations, data planes, usage, audit et son export, jeton de support, usurpation) ; Sentry ; reprise des comptes des partenaires (`scripts/migrate-from-v0.ts`) ([admin plateforme](../04-control-plane/modules/admin-plateforme.md), [notifications](../04-control-plane/modules/notifications-et-evenements.md)).
- **Exploitation** : CI de release (images signées, SBOM), installation des deux machines, Caddy, sauvegardes de nuit, sonde et alertes ([installation](../08-exploitation/installation.md), [observabilité](../08-exploitation/observabilite.md)) ; revue de sécurité et test d'intrusion externe.

**Preuve**, dans l'ordre, sur les machines de production avant tout client :

1. installation depuis une candidate `v1.0.0-rc.N`, en suivant [installation](../08-exploitation/installation.md) mot pour mot ;
2. parcours Playwright contre cette installation, organisation de test, base de la recette comme source : MRR signé égal à l'oracle ;
3. exercice de restauration dans l'objectif de 4 heures pour le plane ;
4. effacement du tenant de test, critères d'effacement vérifiés ([effacer un tenant](../08-exploitation/sauvegarde-et-effacement.md#effacer-un-tenant)) ;
5. suite d'attaque en placement `heberge` ;
6. tag `v1.0.0`, mise à jour par la procédure normale, ouverture du tenant pilote.

**Tests portés** : `test_install` ; réécrit : `test_observability`. Côté app : suppression de compte et d'organisation, erreurs attendues de Sentry.

**À trancher** : hébergeur, lac (SeaweedFS ou S3 de l'hébergeur), fournisseur de courriel, gestionnaire de secrets, emplacement du bucket de sauvegarde ([machines de la v1](../08-exploitation/installation.md#machines-de-la-v1)) ; GlitchTip ou Sentry en région UE ([erreurs](../08-exploitation/observabilite.md#erreurs)).

**Taille** L · **Dépend de** R4 et R7. **Sortie** : `v1.0.0`.

## R9 — HubSpot et rapprochement

Le pack 1.1.0 relie l'application, Stripe et HubSpot par des paires d'identité validées par le client.

- **Plane** : connecteur HubSpot ; entrées `crm_company` et `account_match` ; rapprochement d'identité (`packs/matching.py`, `plane.match_rules`, `plane.match_pairs`, routes `/v1/domains/{d}/matches`) ; l'empreinte des paires entre dans la définition signée ([activation et liaisons](../03-data-plane/packs/activation-et-liaisons.md)).
- **App** : rapprochement dans Domains (accepter, refuser, ajouter des paires).
- **Recette** : schéma `hubspot` déjà généré.

**Preuve** : les 14 comptes absents de HubSpot et les 20 domaines différents apparaissent comme écarts ; une paire acceptée change l'empreinte de la définition ; le MRR reste égal à l'oracle.

**Tests portés** : `test_ingest_hubspot`, `test_match`.

**Taille** M · **Dépend de** R8.

## R10 — Mouvements et rétention

Le board lit d'où vient la variation du MRR.

- **Pack** : `fact_mrr_movement`, `fact_retention_month`, métriques de mouvement, churn logo, NRR et GRR ; rapport `board_monthly` ([modèle Gold](../05-packs/revenus-saas/modele-gold.md), [rapports](../05-packs/revenus-saas/rapports.md#board_monthly--110)).
- **Plane** : option `top` de `query_metric` ; décomposition par mouvement dans les réponses de variation de l'assistant.
- **Recette** : le générateur écrit `expected_movements.json`.

**Preuve** : mouvements égaux à `expected_movements.json` chaque mois ; la somme des mouvements égale la variation du MRR.

**À trancher** : la réactivation, métrique à part ou comptée dans `mrr_new` ([métriques et tests](../05-packs/revenus-saas/metriques-et-tests.md)).

**Taille** M · **Dépend de** R9.

## R11 — Abonnements, PDF et seuils

Le rapport arrive par courriel après chaque rafraîchissement ; un seuil franchi prévient.

- **App** : `ReportMailSubscription` (après `build.published` en ligne : lien du rapport, puis PDF joint) ; `MetricThresholdRule` (seuil décimal, évalué après publication par `metrics.query`, une notification par lot) ([notifications, v1.1](../04-control-plane/modules/notifications-et-evenements.md#v11)).
- **Rendu** : PDF côté serveur depuis la page d'impression. Le corps du courriel ne porte aucun montant ; le PDF joint est le rapport signé, avec ses citations.

**Preuve** : le PDF montre les valeurs de la page du rapport ; sur la recette, un seuil franchi notifie une seule fois par lot.

**Tests portés** : destinataires des abonnements, évaluation des seuils.

**À trancher** : le moteur de rendu PDF ([exports](../03-data-plane/exports/README.md)).

**Taille** S · **Dépend de** R8.

## R12 — Derniers choix et écart expliqué

Les derniers choix signés, et la réponse à « pourquoi ce MRR diffère de Stripe ».

- **Pack** : paramètres `churn_date` et `usage` ([paramètres de 1.1.0](../05-packs/revenus-saas/choix-signes.md#paramètres-de-110)) ; option `monthly_rates` de `currency_conversion`, avec l'entrée `fx_rate` ; 1.1.0 publiée dans `RELEASED`.
- **Plane et app** : écart expliqué entre le MRR signé et le MRR Stripe, par compte et par cause, à partir de `status_reason`, `list_mrr_eur` et des paires d'identité.

**Preuve** : un attendu par option dans les fixtures ; avec `monthly_rates` et une table de taux constante à 0,92, le MRR reste égal à l'oracle ; sur la recette, la somme des écarts expliqués égale la différence entre les deux MRR, chaque mois.

**À trancher** : la forme de l'écart expliqué (rapport du pack ou réponse de l'assistant).

**Taille** S · **Dépend de** R4, R9 et R10. **Sortie** : `v1.1.0`.
