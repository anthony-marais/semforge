# Correspondance ancien → nouveau

Où va chaque morceau du dépôt actuel. Dans ces tables, la colonne de gauche désigne le dépôt actuel et la colonne « Devient » le nouveau. Les numéros S et C renvoient aux registres des [simplifications du data plane](../03-data-plane/simplifications.md) et du [control plane](../04-control-plane/simplifications.md).

En chiffres : le plane passe de 23 344 lignes en 30 paquets à `core` et onze capacités (8 000 à 10 000 lignes visées) ; l'app passe de 21 dossiers `lib/` (≈ 23 000 lignes), 43 fichiers de routeurs et 31 modèles à 10 routeurs et 13 modèles (15 en v1.1).

## Data plane

Paquets de `data-plane/src/data_plane/` :

| Paquet actuel     | Lignes | Devient                                                            | Registre           |
| ----------------- | ------ | ------------------------------------------------------------------ | ------------------ |
| `api/`            | 3 862  | `api.py` de chaque capacité, `app.py`                              | S29                |
| `application/`    | 817    | `service.py` de chaque capacité                                    | S24, S29           |
| `assistant/`      | 265    | `assistant/`                                                       | —                  |
| `auth/`           | 393    | `core/auth.py`, `core/policy.py`, `core/tenant.py`                 | —                  |
| `bronze/`         | 1 670  | `extract/` (connecteurs, atterrissage, porte)                      | S01, S03, S08, S11 |
| `catalog/`        | 773    | Retiré                                                             | S26                |
| `detect/`         | 2 040  | `packs/detect.py`                                                  | S18                |
| `domain/`         | 236    | `core/errors.py`, types des capacités                              | S29                |
| `domains/`        | 713    | `packs/registry.py`, `contracts/schemas/pack.schema.json`          | S19                |
| `extract/`        | 140    | `GET /v1/connectors`, trois connecteurs                            | S07                |
| `gold/`           | 124    | `core/tenant.py` (noms des schémas) ; `star.py` retiré             | S12                |
| `health/`         | 472    | `status/`                                                          | S27                |
| `infrastructure/` | 648    | `store.py` de chaque capacité                                      | S24, S29           |
| `ingestion/`      | 728    | `extract/` ; le mapping devient la liaison (`packs/activation.py`) | S09, S12           |
| `install/`        | 215    | `install/`                                                         | —                  |
| `lake/`           | 844    | `core/storage.py`, `plane-admin purge`                             | S01, S28           |
| `lineage/`        | 584    | `status/lineage.py`                                                | S26                |
| `match/`          | 287    | `packs/matching.py` (v1.1)                                         | S30                |
| `meta/`           | 1 147  | `runs/`, `plane-admin migrate`                                     | S01, S14           |
| `observability/`  | 501    | `core/trace.py`, `runs/usage.py`, `plane-admin trace`              | —                  |
| `packs/`          | 807    | `packs/registry.py`                                                | S20                |
| `pbip/`           | 420    | `exports/pbip.py`                                                  | —                  |
| `pipeline/`       | 256    | Retiré                                                             | S03, S29           |
| `revenue/`        | 111    | SQL du pack `saas_revenue`                                         | S13                |
| `search/`         | 17     | Retiré                                                             | S31                |
| `semantic/`       | 1 812  | `semantic/`                                                        | S22                |
| `semantics/`      | 33     | Retiré (réexport)                                                  | S22, S29           |
| `serving/`        | 230    | `semantic/query.py` ; rôles Gold dans les migrations               | S22                |
| `silver/`         | 212    | Retiré                                                             | S16                |
| `transformation/` | 2 106  | `build/`                                                           | S04, S12, S14      |

Fichiers à la racine du paquet :

| Fichier actuel                                   | Lignes | Devient                                                       | Registre |
| ------------------------------------------------ | ------ | ------------------------------------------------------------- | -------- |
| `config.py`, `deploy_checks.py`                  | 310    | `core/config.py`, `plane-admin check`                         | —        |
| `column_types.py`                                | 145    | `extract/` (types Arrow), `build/publish.py` (types Postgres) | —        |
| `sealing.py`                                     | 106    | `core/secrets.py`                                             | S10      |
| `crypto_storage.py`                              | 306    | Retiré                                                        | S25      |
| `metrics.py`, `storage.py`, `iceberg_catalog.py` | 11     | Retirés (réexports)                                           | S29      |

Hors du paquet : `data-plane/domains/` (huit packs) devient `data-plane/packs/saas_revenue/` seul (S17) ; `data-plane/transform/` (projet dbt et macros de génération) devient le socle `data-plane/dbt/` et le projet jetable de chaque build (S12). Routes de l'API : [correspondance des routes](../03-data-plane/api/routes.md#correspondance-avec-lapi-actuelle).

## Control plane

### Dossiers `lib/`

| Dossier actuel  | Lignes | Devient                                                   | Registre |
| --------------- | ------ | --------------------------------------------------------- | -------- |
| `plane/`        | 2 544  | `server/plane/` (≈ 1 000)                                 | C08, C11 |
| `auth/`         | 1 489  | `server/auth.ts`, `server/roles.ts`                       | C15      |
| `audit/`        | 367    | `server/audit.ts`                                         | —        |
| `email/`        | 1 515  | `server/notifications/` et ses gabarits                   | C04, C07 |
| `logger/`       | 467    | `server/log.ts`                                           | —        |
| `sentry/`       | 233    | `instrumentation.ts`                                      | —        |
| `reports/`      | 842    | `components/reports/`, routeur `reports` ; seuils en v1.1 | C17      |
| `runs/`         | 301    | `server/plane/errors.ts`, routeur `monitor`               | —        |
| `domains/`      | 254    | Routeur `domains`, `components/domains/`                  | —        |
| `packs/`        | 578    | Retiré : le catalogue vient de `GET /v1/packs`            | C11      |
| `metrics/`      | 74     | `components/metric/`                                      | —        |
| `billing/`      | 5 140  | Retiré                                                    | C04      |
| `marketing/`    | 361    | Retiré                                                    | C05      |
| `ai/`           | 80     | Retiré                                                    | C02      |
| `extract/`      | 2 818  | Retiré                                                    | C08      |
| `connectors/`   | 2 245  | Retiré : formulaire tiré de `GET /v1/connectors`          | C08, C09 |
| `sources/`      | 2 063  | Retiré ; la règle des adresses passe dans le plane        | C08, C10 |
| `openmetadata/` | 1 219  | Retiré                                                    | C13      |
| `storage/`      | 118    | Retiré                                                    | C06      |
| `db/`           | 58     | `server/db.ts`                                            | —        |
| `organization/` | 28     | `server/roles.ts`                                         | —        |

Aussi : `mcp/` (1 653 lignes, serveur MCP de développement) n'est pas repris ; `lib/format-metric.ts` et `lib/format-freshness.ts` vont dans `components/metric/`.

### Routeurs tRPC

Les 43 fichiers de `trpc/routers/` :

| Fichiers actuels                                                                                                                 | Devient                                            |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `user/`                                                                                                                          | `account`                                          |
| `organization/index.ts`                                                                                                          | `organization`, `members`                          |
| `organization-source-router`, `source/*` (5), `organization-connector-router`, `connector/*` (5), `organization-pipeline-router` | `sources`, réduit au relais du plane (C08)         |
| `organization-domain-router`, `domain-detect`, `organization-pack-router`, `organization-lineage-router`                         | `domains`                                          |
| `organization-match-router`                                                                                                      | `domains`, en v1.1                                 |
| `organization-report-router`, `organization-report-push-router`                                                                  | `reports`                                          |
| `organization-ai-router`                                                                                                         | `assistant`, réécrit (C02)                         |
| `organization-health-router`                                                                                                     | `monitor`                                          |
| `notification/`                                                                                                                  | `notifications`                                    |
| `admin/` (4)                                                                                                                     | `admin` ; `admin-notification-router` retiré (C20) |
| `organization-journey-router`                                                                                                    | Retiré (C19)                                       |
| `organization-lake-router`, `organization-catalog-router`                                                                        | Retirés (C13, C14)                                 |
| `organization-credit-router`, `organization-lead-router`, `organization-subscription-router`, `subscription/*` (5)               | Retirés (C01, C03, C04)                            |
| `contact/`, `storage/`                                                                                                           | Retirés (C06, C07)                                 |
| `app.ts`                                                                                                                         | Racine de `server/trpc/routers/`                   |

### Pages

| Aujourd'hui, sous `/dashboard`                                                                   | Devient                                                                                                  |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Accueil `(home)`                                                                                 | `/o/[slug]`                                                                                              |
| `organization` (lecteur, cartes de domaine)                                                      | `/o/[slug]` et `/o/[slug]/reports/[id]`                                                                  |
| `organization/sources`, `ingestion`, `ingestion/[sourceId]`, `connectors`, `destinations`        | `/o/[slug]/sources`, `/o/[slug]/sources/[connectionId]`                                                  |
| `organization/domains`, `domains/[domain]`, `domains/sheet`, `lake`, `catalog`, `lineage`        | `/o/[slug]/domains`, `/o/[slug]/domains/[domain]`                                                        |
| `organization/health`, `alerts`                                                                  | `/o/[slug]/monitor`                                                                                      |
| `organization/chatbot`                                                                           | `/o/[slug]/assistant`                                                                                    |
| `organization/settings`, `(home)/settings`                                                       | `/o/[slug]/settings/…`                                                                                   |
| `(home)/notifications`, `notifications/[id]`                                                     | Cloche de l'en-tête ; préférences dans `/o/[slug]/settings/notifications`                                |
| `onboarding`                                                                                     | `/onboarding`                                                                                            |
| `organization-invitation/[invitationId]`                                                         | `/invitation/[id]`                                                                                       |
| `admin/users`, `admin/organizations`                                                             | `/admin/users`, `/admin/organizations` ; nouveaux : `/admin/data-planes`, `/admin/usage`, `/admin/audit` |
| `organization/leads`, `choose-plan`, `billing/return`, `admin/app-config`, `admin/notifications` | Retirés (C01, C04, C20)                                                                                  |

Sous `/auth` : `sign-in`, `sign-up`, `verify` (code 2FA), `verify-email`, `forgot-password` et `reset-password` gardent leur rôle dans `(auth)/` ; `banned` devient un message à la connexion. Le détail écran par écran : [navigation](../01-produit/ecrans/README.md#navigation).

### Modèles Prisma

| Sort                    | Modèles                                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gardés (12)             | `User`, `Session`, `Account`, `Verification`, `Passkey`, `TwoFactor`, `Organization`, `Member`, `Invitation`, `DataPlane`, `Notification`, `AuditEvent`                                  |
| Nouveau (1)             | `PlaneEvent`                                                                                                                                                                             |
| Gardés pour la v1.1 (2) | `ReportMailSubscription`, `MetricThresholdRule`                                                                                                                                          |
| Passés au plane (6)     | `Source` → `plane.connections` ; `MatchContract`, `MatchPair` → `plane.match_rules`, `plane.match_pairs` ; `PlatformSignature`, `PlatformLexicon`, `OrganizationPack` → packs de l'image |
| Retirés (11)            | `Lead`, `AiChat`, `CreditBalance`, `CreditTransaction`, `CreditDeductionFailure`, `Order`, `OrderItem`, `Subscription`, `SubscriptionItem`, `BillingEvent`, `ReportPdfExport`            |

Champs et index : [modèle de données](../04-control-plane/modele-de-donnees.md).

## Commandes et variables

- Commandes et scripts (`start-*.sh`, `plane-obs-lookup`, piles de l'atelier) : [ce qui change](../08-exploitation/README.md#ce-qui-change-par-rapport-à-aujourdhui).
- Variables d'environnement retirées : [secrets et clés](../08-exploitation/secrets-et-cles.md#ce-qui-disparaît).

## Tests

Un test **porté** garde son intention et ses cas, réécrit contre la nouvelle API. Un test **réécrit** protège la même chose sous une autre forme. Un test **non porté** suit un chemin retiré ; s'il contient un cas encore valable (par exemple l'activation qui enregistre la version, dans `test_usecases_ca06`), ce cas passe dans les tests de la capacité concernée.

### Data plane : 73 fichiers

Portés (32), par tranche :

| Tranche | Tests                                                                                                                                                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R0      | `test_placement`, `test_deploy_checks`, `test_object_storage_fake`                                                                                                                                                                                                         |
| R1      | `test_jwt_attack`, `test_tenant_isolation`, `test_policy`, `test_object_prefix`                                                                                                                                                                                            |
| R2      | `test_bronze_gate`, `test_bronze_s3`, `test_ingest_sql`, `test_plane_meta_worker`, `test_sql_idempotence`, `test_blocking_and_types`                                                                                                                                       |
| R3      | `test_saas_mrr`, `test_dbt_build`, `test_build_run`, `test_domain_build_queue`, `test_blocking_generic`, `test_model_types`, `test_detect_corpus`, `test_detect_score`, `test_signature_bindings`, `test_metric_engine_r11`, `test_metric_currency`, `test_semantic_ossie` |
| R4      | `test_ingest_stripe`                                                                                                                                                                                                                                                       |
| R5      | `test_gold_rollback`                                                                                                                                                                                                                                                       |
| R7      | `test_assistant_mrr`, `test_pbip`                                                                                                                                                                                                                                          |
| R8      | `test_install`                                                                                                                                                                                                                                                             |
| R9      | `test_ingest_hubspot`, `test_match`                                                                                                                                                                                                                                        |

Réécrits (13) :

| Test actuel                        | Devient                                         | Tranche |
| ---------------------------------- | ----------------------------------------------- | ------- |
| `test_no_infra_imports`            | Contrats import-linter                          | R0      |
| `test_usecases_open_submit`        | Ouverture du tenant ; dépôt CSV                 | R1, R2  |
| `test_plane_api`                   | Intégration des routes de connexions et de runs | R2      |
| `test_usecases_get_run`            | `GET /v1/runs/{id}`                             | R2      |
| `test_usecases_domain`             | Unitaires des services, sans I/O                | R2      |
| `test_mapping`                     | Staging tiré de la liaison                      | R3      |
| `test_mapping_missing_column_code` | `BINDING_COLUMN_MISSING`                        | R3      |
| `test_build_domain`                | `build/` sur un Bronze local, rien de publié    | R3      |
| `test_phantom_domain`              | Pack de test minimal                            | R3      |
| `test_usecases_metrics`            | Catalogue des métriques, données de rapport     | R6      |
| `test_lineage_graph`               | `GET /v1/domains/{d}/lineage`                   | R6      |
| `test_purge_source`                | `plane-admin purge`                             | R7      |
| `test_observability`               | Trace, compteurs, `plane-admin trace`           | R8      |

Non portés (28) :

| Chemin retiré                                 | Tests                                                                                                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Événements, Silver incrémental, Gold fusionné | `test_bronze_events` (S03), `test_incremental_silver`, `test_silver_store` (S04), `test_incremental_gold` (S14)                                                            |
| Générateurs de modèles, compilation synchrone | `test_dbt_models_generated`, `test_pack_star`, `test_stream_mappers` (S12), `test_compile_mapping` (S08, S15)                                                              |
| Connecteurs et chemins d'extraction retirés   | `test_ingest_folder`, `test_seatunnel_seam` (S08), `test_official_path` (S07), `test_ingestion_state` (S09), `test_bronze_pilot` (S11)                                     |
| Détection générique                           | `test_detect_graph`, `test_detect_profile` (S18)                                                                                                                           |
| Packs signés et autres packs                  | `test_pack_bundle`, `test_pack_draft`, `test_pack_versioning` (S20), `test_odcs_sales_contract`, `test_pack_catalog` (S17, S27), `test_dbt_medallion` (S03, S06, S17, S31) |
| Sémantique en double, approbation séparée     | `test_semantics_store` (S05, S24), `test_usecases_ca06` (S24, S30)                                                                                                         |
| Chiffrement Parquet, scellement               | `test_crypto_storage` (S25), `test_sealing` (S10)                                                                                                                          |
| Catalogue, santé de plateforme, explorateur   | `test_catalog_tenant` (S26), `test_platform_health` (S27), `test_lake_explore` (S28)                                                                                       |

### Control plane : 88 fichiers

Vitest dans `tests/` et `lib/`, Playwright dans `tests/e2e/` (`control-plane/e2e/` dans le nouveau dépôt).

Portés (37) :

| Thème                            | Tests                                                                                                                                                      | Tranche  |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Authentification                 | `auth-errors`, `auth-redirect`, `auth-server`, `auth-schemas`, `admin-two-factor`, `email-verification`, `proxy-session` ; Playwright `auth`, `passkeys`   | R1       |
| Organisations et membres         | `organization`, `organization-membership`, `organization-role`, `organization-slug`, `invitation-errors` (Vitest et Playwright), `invitation-signup`       | R1       |
| Passerelle et erreurs du plane   | `plane-gateway`, `plane-jwt-role`, `plane-resolve-url`, `plane-unreachable` ; `plane-build-errors`, `error-catalog`, `connection-errors`, `failure-notice` | R1 ; R2  |
| Audit                            | `record-audit` ; `record-metric-audit` (signature)                                                                                                         | R1 ; R5  |
| Lecture                          | `format-metric`, `pack-reports` ; Playwright `modal-history`                                                                                               | R6       |
| Suppression et erreurs attendues | `account-deletion`, `account-deletion-db`, `delete-cascade`, `sentry-expected-errors`, `sentry-scope-isolation`                                            | R8       |
| Notifications                    | `notification-schemas` ; `report-mail-recipients`, `threshold-eval`                                                                                        | R2 ; R11 |

Réécrits (12) :

| Tests actuels                                                                              | Devient                                                  | Tranche |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ------- |
| `product-roles`, `organization-permissions-push`                                           | Quatre rôles (C15)                                       | R1      |
| `host-guard`                                                                               | Règle des adresses du plane, suite d'attaque             | R2      |
| `activated-domain`, `domain-selection`, `domain-groups`, `domain-sheets`, `domain-ranking` | Écran Domains ; le classement vient du plane             | R3      |
| `report-pdf`                                                                               | Page d'impression (C17)                                  | R6      |
| Playwright `application`, `parcours-client`, `parcours-donnees`                            | Parcours nominal sur la recette, étendu à chaque tranche | R1 à R8 |

Non portés (39) :

| Raison                                                                                                             | Tests                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Facturation de Semforge (C04)                                                                                      | `admin-subscription-access-logic`, `admin-subscription-access-schema`, `admin-subscription-actions`, `billing-entitlements`, `billing-event-claim`, `billing-event-db`, `checkout-metadata`, `checkout-mode`, `payment-redirect`, `plan-presentation` |
| Chat à crédits (C02)                                                                                               | `ai-chat-errors`                                                                                                                                                                                                                                      |
| Façade d'extraction, catalogue de connecteurs (C08, C09)                                                           | `connector-catalog`, `connector-studio`, `submit-plan`, `stream-draft`, `discovered-fields`, `live-sources`, `connection-summary`                                                                                                                     |
| OpenMetadata (C13)                                                                                                 | `openmetadata-enrich-proposals`, `openmetadata-tenant`                                                                                                                                                                                                |
| Packs côté SaaS (C11)                                                                                              | `client-packs`, `pack-bundle`, `organization-packs`, `pack-usage`                                                                                                                                                                                     |
| Leads (C01)                                                                                                        | `suivi-commercial`                                                                                                                                                                                                                                    |
| Écrans Lake et Catalog (C14)                                                                                       | `schema-graph`                                                                                                                                                                                                                                        |
| Orchestration « un clic » (C19)                                                                                    | `domain-journey`                                                                                                                                                                                                                                      |
| Serveur MCP du gabarit                                                                                             | `repository`, `schema`, `server`, `stdio`                                                                                                                                                                                                             |
| Rendu de composants : pas de test unitaire de rendu ([stratégie](../07-qualite/strategie-de-tests.md#obligations)) | `backup-codes-panel`, `checkbox`, `disabled-controls`, `email-verification-card`, `email-verification-result-card`, `progress`, `slider`                                                                                                              |
| Utilitaire non repris                                                                                              | `utils`                                                                                                                                                                                                                                               |

## Documentation

Le sort de `docs/` de l'ancien dépôt. Ce qui n'est pas repris reste lisible au dernier tag de l'ancien dépôt.

| Dossier actuel                           | Fichiers | Devient                                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `00-articles/`, `00-books-ressources/`   | 23       | Restent dans l'ancien dépôt (lectures, veille)                                                                                                                                                                                                                                          |
| `01-produit/`                            | 8        | [00-cadrage](../00-cadrage/README.md) et [01-produit](../01-produit/README.md) ; le catalogue des fonctions et la feuille de route deviennent le [périmètre](../00-cadrage/perimetre.md) et les [tranches](tranches.md)                                                                 |
| `02-architecture/`                       | 22       | [02-architecture](../02-architecture/README.md), [03-data-plane](../03-data-plane/README.md), [08-exploitation](../08-exploitation/README.md) ; chaque `decision-*.md` encore valable est résumée dans un ADR ou dans la page qui l'applique                                            |
| `03-data-products/`                      | 8        | [05-packs](../05-packs/README.md) (`pack-revenus-saas.md` → [revenus-saas](../05-packs/revenus-saas/README.md)), [sous-ensemble Ossie](../06-contrats/ossie-sous-ensemble.md) ; le croisement Sales-Finance attend ses packs                                                            |
| `04-consommation/`                       | 4        | [Exports](../03-data-plane/exports/README.md), [rapports du pack](../05-packs/revenus-saas/rapports.md) ; les sources externes et l'OSINT restent dehors                                                                                                                                |
| `05-ia-et-gouvernance/`                  | 6        | [Assistant](../03-data-plane/assistant/README.md), [rôles et droits](../01-produit/roles-et-droits.md), [sécurité](../02-architecture/securite.md), [effacement](../08-exploitation/sauvegarde-et-effacement.md)                                                                        |
| `06-stack/`                              | 6        | [Vue d'ensemble](../02-architecture/vue-d-ensemble.md), [dépendances du plane](../03-data-plane/structure-du-code.md#dépendances) ; les veilles restent dans l'ancien dépôt                                                                                                             |
| `07-construction/`                       | 22       | Remplacé par ce dossier ; reste comme historique                                                                                                                                                                                                                                        |
| `08-reference/`                          | 3        | [Règles de reconstruction](../00-cadrage/regles-de-reconstruction.md) (les principes en sont les invariants), [glossaire](../00-cadrage/glossaire.md)                                                                                                                                   |
| `09-standards-dev/`                      | 7        | `collaboration.md` copié tel quel ; le reste dans [façon de travailler](../00-cadrage/regles-de-reconstruction.md#façon-de-travailler), [CI](../07-qualite/ci.md), [secrets et clés](../08-exploitation/secrets-et-cles.md), [commandes](../08-exploitation/atelier-local.md#commandes) |
| `10-cartographie/`                       | 6        | Source de cette page ; reste comme photographie de l'ancien dépôt                                                                                                                                                                                                                       |
| `11-suivi/`                              | 6        | Remplacé par le suivi des tranches ; reste comme historique                                                                                                                                                                                                                             |
| `adr/`                                   | 5        | [ADR repris](../02-architecture/decisions/README.md#adr-repris-de-lexistant)                                                                                                                                                                                                            |
| `journal/`                               | 16       | Reste dans l'ancien dépôt                                                                                                                                                                                                                                                               |
| `README.md`, `presentation-du-projet.md` | 2        | Remplacés par le [README de ce dossier](../README.md) ; la présentation reste dans l'ancien dépôt                                                                                                                                                                                       |
