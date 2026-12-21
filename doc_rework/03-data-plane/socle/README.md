# Socle (`core`)

Ce que toutes les capacités utilisent : configuration, tenant, base, stockage, secrets, trace, erreurs. Le jeton et les droits ont leur page : [authentification et droits](authentification-et-droits.md).

## Configuration

Module `core/config.py`. Une classe `Settings` lue une fois au démarrage depuis l'environnement. Aucune autre partie du code ne lit `os.environ`.

| Groupe        | Variables                                                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Placement     | `DATA_PLANE_PLACEMENT`, `DATA_PLANE_SITE`                                                                                                                              |
| Base          | `PLANE_DATABASE_URL` (rôle `plane_api` ou `plane_worker` selon le processus) ; `PLANE_OWNER_DATABASE_URL` (rôle `plane_owner`), lu par `plane-admin migrate` seulement |
| Lac           | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` (= `lake`), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`                                                                         |
| Clés          | `PLANE_SECRET_KEY` (+ `PLANE_SECRET_KEY_PREVIOUS` pendant une rotation), `PLANE_HASH_KEY`, `CONTROL_PLANE_JWT_PUBLIC_KEYS`, `PLANE_EVENTS_PRIVATE_KEY`                 |
| Control plane | `CONTROL_PLANE_EVENTS_URL`, `CONTROL_PLANE_JWT_ISSUER`                                                                                                                 |
| API           | `PLANE_API_PORT` (8080 par défaut)                                                                                                                                     |
| Worker        | `PLANE_WORKER_CONCURRENCY` (2 par défaut), `PLANE_TMP_DIR`, `DUCKDB_MEMORY_LIMIT` (`1GB`), `DUCKDB_THREADS` (2)                                                        |
| Power BI      | `BI_PUBLIC_HOST`, `BI_PUBLIC_PORT`, `BI_DATABASE` : l'adresse donnée dans les accès Power BI ([PBIP](../exports/pbip.md))                                              |
| Assistant     | `ASSISTANT_MODEL_URL`, `ASSISTANT_MODEL_NAME`, `ASSISTANT_TIMEOUT_S` (8 par défaut). URL absente : mode règles                                                         |
| Optionnel     | `SENTRY_DSN`, `LOG_LEVEL`                                                                                                                                              |

Valeurs, secrets et rotation : [secrets et clés](../../08-exploitation/secrets-et-cles.md).

Les contrôles de placement ([placements](../../02-architecture/placements.md#contrôles-au-démarrage)) s'exécutent dans `Settings.check()` ; un échec arrête le processus avec le code et la variable en cause.

## Tenant

Module `core/tenant.py` et capacité `tenants`. Le contexte d'un appel (`Caller`) porte `tenant`, `sub`, `role`, `act`, `trace_id`. Il vient du jeton ; les services le reçoivent en premier argument.

Noms dérivés, calculés à un seul endroit :

| Fonction                            | Résultat                                                         |
| ----------------------------------- | ---------------------------------------------------------------- |
| `lake_prefix(tenant)`               | `t4k9m2x7q1ab/`                                                  |
| `gold_schema(tenant, domain, slot)` | `g_t4k9m2x7q1ab__saas_revenue` (+ `__draft`, `__prev`, `__next`) |
| `gold_role(tenant, kind)`           | `g_t4k9m2x7q1ab_live`, `_draft`, `_bi`                           |

Cycle de vie :

| Action                        | Effet                                                                                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ouvrir (`POST /v1/tenant`)    | Ligne `plane.tenants` en `active`, rôles `g_<tenant>_live` et `g_<tenant>_draft` créés et donnés à `plane_api`, objet marqueur `<tenant>/.tenant`. Idempotent                                                                                |
| Lire (`GET /v1/tenant`)       | État, date de création, placement, site, version du plane                                                                                                                                                                                    |
| Effacer (`DELETE /v1/tenant`) | Passe en `erasing`, crée un travail d'effacement : runs annulés, schémas Gold supprimés, rôles supprimés, préfixe vidé, lignes du tenant supprimées. Finit en `erased` avec `erased_at` et `erased_by`, et écrit l'événement `tenant.erased` |

Un appel avec un tenant `erased` reçoit `410 TENANT_ERASED` ; un tenant inconnu, `404 TENANT_NOT_FOUND` (sauf `POST /v1/tenant`).

## Base

Module `core/db.py`.

- Un pool psycopg par processus.
- `transaction()` pour l'écriture ; `read_gold(caller, target)` ouvre une transaction en lecture seule, fait `SET LOCAL ROLE`, fixe `statement_timeout` et un `search_path` vide.
- Aucune requête construite par concaténation : identifiants via `psycopg.sql.Identifier`, valeurs liées.

## Stockage

Module `core/storage.py`. Interface `ObjectStorage` : `put`, `get`, `list`, `delete_prefix`, `presign_put`, `exists`. Deux implémentations : S3 et dossier local (tests). Toutes les clés passent par `key(caller, *parts)` ([garde de préfixe](../stockage/lac.md#garde-de-préfixe)).

DuckDB lit le lac directement par `httpfs`, avec des identifiants injectés dans le profil du build, jamais écrits sur disque en clair hors du dossier temporaire du run.

## Secrets

Module `core/secrets.py`.

| Fonction                                 | Algorithme                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `seal(caller, connection_id, plaintext)` | AES-256-GCM, nonce de 12 octets, données associées = `tenant ‖ connection_id`, clé `PLANE_SECRET_KEY` ; renvoie le chiffré et la version de clé |
| `unseal(…)`                              | Inverse ; essaie la clé précédente pendant une rotation                                                                                         |
| `hash_sensitive(tenant, value)`          | HMAC-SHA256 avec une clé dérivée par HKDF de `PLANE_HASH_KEY` et du tenant ; sortie en hexadécimal préfixée `h:`                                |

Rotation de `PLANE_SECRET_KEY` : `plane-admin rotate-secrets` rechiffre toutes les connexions avec la nouvelle clé, puis la précédente peut être retirée.

## Trace et journaux

Module `core/trace.py`.

- Middleware : lit `traceparent` ou en crée un ; le met dans le contexte et dans la réponse.
- Le run garde `trace_id` ; le worker le remet dans son contexte.
- Journaux JSON sur la sortie standard : `ts`, `level`, `msg`, `trace_id`, `tenant`, `run_id`, `step`, `code`.
- Filtre de secrets sur chaque enregistrement : champs secrets connus des connecteurs, motifs (`sk_live_`, `rk_live_`, `postgres://user:pass@`).

## Erreurs

Module `core/errors.py`. `PlaneError(code, detail=None)`. Le code porte le statut HTTP, le caractère transitoire ou permanent et le message par défaut. Le catalogue complet est dans [codes d'erreur](../runs/erreurs.md). Une exception non prévue devient `INTERNAL` avec l'identifiant de trace ; son détail ne part pas dans la réponse.
