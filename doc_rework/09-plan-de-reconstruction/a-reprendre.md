# À reprendre

Les fichiers de l'ancien dépôt qui entrent dans le nouveau. Ils ont été éprouvés par des tests et des démonstrations ; on garde leur savoir, pas leur forme. Tout ce qui n'est pas ici s'écrit depuis ce dossier ([principes](README.md#principes)).

## Comment porter

1. Lire le fichier et ses tests. Écrire d'abord les tests dans la nouvelle structure, avec les cas repris, puis le code.
2. Réécrire à la structure cible : noms de la capacité, codes du catalogue d'erreurs, aucun import d'un chemin retiré. Ne prendre que la partie utile d'un fichier qui sert aussi un chemin retiré.
3. Garder les cas limites et les commentaires qui énoncent une contrainte ; retirer les références de suivi (« R11 — », « C4-02 »).
4. Citer l'origine (chemin et commit de l'ancien dépôt) dans la description de la PR, jamais dans le code.

## Data plane

Chemins relatifs à `data-plane/src/data_plane/` ; destinations relatives au même dossier du nouveau dépôt.

| Fichier actuel                                           | Lignes          | Ce qu'on garde                                                                                                                                   | Va dans                                                       | Tranche |
| -------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | ------- |
| `config.py`, `deploy_checks.py`                          | 249 + 61        | Lecture de l'environnement, contrôles de placement au démarrage                                                                                  | `core/config.py`, `plane-admin check`                         | R0      |
| `observability/trace.py`                                 | 111             | `traceparent`, contexte d'appel                                                                                                                  | `core/trace.py`                                               | R0      |
| `auth/jwt_tokens.py`, `auth/policy.py`, `auth/tenant.py` | 56 + 59 + 251   | Vérification EdDSA, matrice action × rôle, validation de l'identifiant et noms dérivés ; la revendication `org` devient `tenant`, `act` s'ajoute | `core/auth.py`, `core/policy.py`, `core/tenant.py`            | R1      |
| `serving/gold_roles.py`                                  | 114             | Création des rôles Gold et de leurs droits                                                                                                       | Migrations (`plane.open_tenant_roles`), `tenants/service.py`  | R1      |
| `meta/worker.py`, `meta/runs.py`, `meta/steps.py`        | 337 + 372 + 168 | Prise `FOR UPDATE SKIP LOCKED`, battement de cœur, reprise des runs orphelins, idempotence, étapes journalisées                                  | `runs/queue.py`, `runs/store.py`, `runs/service.py`           | R2      |
| `bronze/gate.py`                                         | 318             | Contrôles d'acceptation d'une extraction                                                                                                         | `extract/gate.py`                                             | R2      |
| `bronze/ingest_sql.py`, `bronze/ingest_csv.py`           | 216 + 147       | Les cas couverts par leurs tests ; la lecture passe à dlt                                                                                        | `extract/connectors/postgres.py`, `extract/connectors/csv.py` | R2      |
| `column_types.py`                                        | 145             | Types source → Arrow → Postgres : argent exact, vraies dates                                                                                     | `extract/`, `build/publish.py`                                | R2      |
| `detect/score.py`                                        | 469             | Score déterministe d'une table contre une entrée, synonymes                                                                                      | `packs/detect.py`                                             | R3      |
| `revenue/mrr.py`                                         | 110             | Les règles du MRR et des mouvements (`_movement`) comme spécification : traduites en SQL du pack, leurs cas deviennent des fixtures              | `packs/saas_revenue/<version>/models/`, `fixtures/`           | R3, R10 |
| `semantic/house_engine.py`                               | 396             | Compilation Ossie → SQL dans le périmètre de l'ADR 0003                                                                                          | `semantic/engine.py`                                          | R3      |
| `transformation/publish.py`                              | 255             | Publication du Gold, droits, `__prev`                                                                                                            | `build/publish.py`, réécrit en bascule de schémas             | R3, R5  |
| `bronze/ingest_stripe.py`                                | 94              | Objets lus, pagination                                                                                                                           | `extract/connectors/stripe.py`                                | R4      |
| `pbip/compile.py`                                        | 419             | Structure du projet PBIP, connexion sans secret                                                                                                  | `exports/pbip.py`                                             | R7      |
| `assistant/ask.py`, `assistant/ollama.py`                | 186 + 78        | Intentions, refus, appel d'un modèle compatible OpenAI                                                                                           | `assistant/`                                                  | R7      |
| `lake/purge.py`                                          | 252             | Épinglage par les lots, choix des extractions à garder                                                                                           | `plane-admin purge`                                           | R7      |
| `install/render.py`                                      | 214             | Rendu des gabarits par placement et par site                                                                                                     | `install/render.py`                                           | R8      |
| `bronze/ingest_hubspot.py`, `match/pairs.py`             | 99 + 282        | Objets HubSpot lus ; règles et paires de rapprochement                                                                                           | `extract/connectors/hubspot.py`, `packs/matching.py`          | R9      |

## Pack et corpus

| Fichier actuel                                                                               | Ce qu'on garde                                                                                                       | Va dans                                         | Tranche          |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------- |
| `data-plane/domains/saas_revenue/pack.yaml`, `model.yaml`, `sources/subscription_month.yaml` | Point de départ des entrées et du grain ; le nouveau `pack.yaml` porte entrées, méthodes, paramètres et règles fixes | `data-plane/packs/saas_revenue/1.0.0/pack.yaml` | R3               |
| `data-plane/domains/saas_revenue/metrics/saas_revenue.ossie.yaml`                            | `mrr`, `arr`, `paying_accounts` ; la lecture stock passe sur la métrique (S23)                                       | `…/1.0.0/metrics/`                              | R3               |
| `data-plane/domains/saas_revenue/reports/signed_mrr.json`                                    | Le rapport, au format unique (S21) ; `mrr_overview.json` n'est pas repris                                            | `…/1.0.0/reports/`                              | R3               |
| `data-plane/domains/saas_revenue/eval/questions.yaml`                                        | Questions d'évaluation de l'assistant                                                                                | `…/1.0.0/eval/`                                 | R3, jouées en R7 |
| `data-plane/tests/detect_corpus/saas.json`, `saas_holdout.json`                              | Cas de détection du pack                                                                                             | Tests de `packs/detect.py`                      | R3               |

Les autres cas du corpus (`cases.json`, `holdout.json`, `real.json`) suivent la détection générique (S18).

## Control plane

Chemins relatifs à `control-plane/`.

| Fichier actuel                                                                                                                             | Lignes    | Ce qu'on garde                                                                    | Va dans                                           | Tranche                 |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------- |
| `lib/logger/logger.ts`, `lib/logger/context.ts`                                                                                            | 343 + 82  | Journal JSON, contexte de requête, filtre des secrets                             | `server/log.ts`                                   | R0                      |
| `lib/auth/index.ts`                                                                                                                        | 489       | Configuration Better Auth : organisation, passkey, 2FA, admin, usurpation         | `server/auth.ts`                                  | R1                      |
| `lib/plane/jwt.ts`                                                                                                                         | 107       | Signature EdDSA, `kid`, durée de 5 minutes                                        | `server/plane/token.ts`                           | R1                      |
| `lib/plane/gateway.ts`, `http-gateway.ts`, `transport.ts`, `resolve-url.ts`, `unreachable.ts`                                              | 597       | Interface typée, délais, choix du plane d'une organisation, plane injoignable     | `server/plane/gateway.ts`, `server/plane/http.ts` | R1                      |
| `lib/plane/fake-gateway.ts`                                                                                                                | 605       | Faux plane en mémoire, réduit aux routes de la v1 et tenu par la suite de contrat | `server/plane/fake.ts`                            | R1, puis chaque tranche |
| `lib/audit/record-audit.ts`                                                                                                                | 200       | Écriture d'audit sans secret                                                      | `server/audit.ts`                                 | R1                      |
| `lib/email/resend.ts` et les gabarits d'invitation, d'invitation révoquée, de vérification, de réinitialisation et de changement d'adresse | 170 + 401 | Envoi, gabarits React Email                                                       | `server/notifications/`                           | R1                      |
| `lib/runs/error-catalog.ts`                                                                                                                | 141       | Code d'erreur → message et action                                                 | `server/plane/errors.ts`, `messages/`             | R2                      |
| `lib/format-metric.ts`, `lib/format-freshness.ts`                                                                                          | 100 + 19  | Formatage des montants et de la fraîcheur                                         | `components/metric/`                              | R3                      |
| `lib/sentry/expected-errors.ts`                                                                                                            | 233       | Filtre des erreurs attendues                                                      | `instrumentation.ts`                              | R8                      |
| `lib/reports/threshold-eval.ts`, gabarits d'abonnement et d'alerte de seuil                                                                | 80        | Comparaison décimale d'un seuil                                                   | `server/notifications/`                           | R11                     |

## Recette

Chemins relatifs à `recette/editeur-saas/`.

| Fichier actuel                     | Lignes    | Ce qu'on garde                                                       | Va dans                                                                | Tranche                 |
| ---------------------------------- | --------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------- |
| `generate.py`, `expected_mrr.json` | 488 + 162 | Tels quels ; un changement demande un ADR                            | Même place                                                             | R0                      |
| `docker-compose.yml`, `load.sh`    | 33 + 16   | Base isolée sur le port 5436                                         | Service `recette-db` de `deploy/atelier/compose.yml`, profil `recette` | R0                      |
| `check_parcours.py`, `parcours.sh` | 614 + 21  | Les vérifications, réécrites contre la nouvelle API, étape par étape | `check.py`, appelé par `make recette`                                  | R0, puis chaque tranche |

## Ce qu'on ne reprend pas, même si ça marche

- Le générateur de modèles (`data-plane/transform/macros/semforge.sql`) et les modèles qu'il appelle (S12).
- `revenue/mrr.py` comme code : il ne sert que de spécification (S13).
- Les clients de routes retirées : `lib/plane/client-lake.ts`, `client-packs.ts`, `client-platform.ts`, `client-sources.ts`, `pack-bundle.ts`.
- Le double chiffrement : `sealing.py`, `crypto_storage.py` (S10, S25).
- Les gabarits de courriel de la facturation et du contact (C04, C07).
