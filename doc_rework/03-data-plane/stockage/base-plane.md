# Base du plane

Une base Postgres, deux familles de schémas : `plane` pour les métadonnées, `g_<tenant>__<domain>` pour le Gold. Les migrations sont des fichiers SQL numérotés (`data-plane/migrations/0001_init.sql`…) appliqués par `plane-admin migrate` ; le plane refuse de démarrer si la base n'est pas à jour.

## Schéma `plane`

Toutes les tables qui portent `tenant_id` sont lues et écrites par les `store.py` avec un filtre sur le tenant du jeton. Les identifiants sont des UUID v7.

### Tenants et connexions

```sql
CREATE TABLE plane.tenants (
  tenant_id   text PRIMARY KEY CHECK (tenant_id ~ '^t[a-z0-9]{11}$'),
  status      text NOT NULL CHECK (status IN ('active','erasing','erased')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  erased_at   timestamptz,
  erased_by   text                       -- sub du jeton ; la ligne reste comme trace d'effacement
);

CREATE TABLE plane.connections (
  connection_id      uuid PRIMARY KEY,
  tenant_id          text NOT NULL REFERENCES plane.tenants,
  connector          text NOT NULL CHECK (connector IN ('postgres','stripe','csv','hubspot')),
  name               text NOT NULL,
  config             jsonb NOT NULL,     -- champs non secrets seulement
  secret             bytea,              -- nonce ‖ chiffré ‖ tag (AES-256-GCM)
  secret_key_version smallint,
  last_test_at       timestamptz,
  last_test_code     text,               -- NULL si le dernier test est vert
  created_by         text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, name)
);

CREATE TABLE plane.streams (
  connection_id uuid NOT NULL REFERENCES plane.connections ON DELETE CASCADE,
  stream        text NOT NULL,           -- 'public.subscription_month', 'invoice'
  selected      boolean NOT NULL DEFAULT false,
  mode          text NOT NULL DEFAULT 'full' CHECK (mode IN ('full','append')),
  cursor_column text,
  cursor_value  text,
  sensitive_columns text[] NOT NULL DEFAULT '{}',
  columns       jsonb NOT NULL,          -- [{name, type, nullable}] de la dernière découverte
  discovered_at timestamptz NOT NULL,
  PRIMARY KEY (connection_id, stream)
);

CREATE TABLE plane.uploads (
  upload_id  uuid PRIMARY KEY,
  tenant_id  text NOT NULL,
  filename   text NOT NULL,
  size_bytes bigint NOT NULL,
  status     text NOT NULL CHECK (status IN ('pending','received','loaded','expired')),
  created_at timestamptz NOT NULL DEFAULT now()
);
```

### Extractions

```sql
CREATE TABLE plane.extracts (
  extract_id    uuid PRIMARY KEY,
  tenant_id     text NOT NULL,
  connection_id uuid NOT NULL,
  stream        text NOT NULL,
  run_id        uuid NOT NULL,
  extracted_at  timestamptz NOT NULL,
  status        text NOT NULL CHECK (status IN ('landed','rejected')),
  reject_code   text,
  row_count     bigint NOT NULL,
  byte_count    bigint NOT NULL,
  schema_hash   text NOT NULL,
  manifest_key  text NOT NULL
);
CREATE INDEX extracts_latest ON plane.extracts (tenant_id, connection_id, stream, extracted_at DESC)
  WHERE status = 'landed';
```

### Domaines, définitions, lots

```sql
CREATE TABLE plane.activations (
  tenant_id      text NOT NULL,
  domain         text NOT NULL,          -- identifiant du pack
  status         text NOT NULL CHECK (status IN ('active','inactive')),
  signed_version int,                    -- version de définition en ligne ; NULL avant signature
  activated_by   text NOT NULL,
  activated_at   timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, domain)
);

CREATE TABLE plane.schedules (
  tenant_id   text NOT NULL,
  domain      text NOT NULL,
  cadence     text NOT NULL CHECK (cadence IN ('manual','daily','hourly')),
  at_time     time,                      -- pour daily
  timezone    text NOT NULL,
  next_due_at timestamptz,
  PRIMARY KEY (tenant_id, domain)
);

CREATE TABLE plane.definitions (
  tenant_id    text NOT NULL,
  domain       text NOT NULL,
  version      int  NOT NULL,
  status       text NOT NULL CHECK (status IN ('draft','signed','superseded')),
  pack_version text NOT NULL,
  bindings     jsonb NOT NULL,           -- entrée → connexion, stream, colonnes, constantes
  parameters   jsonb NOT NULL,           -- choix signables
  metrics_meta jsonb NOT NULL,           -- libellés, descriptions, synonymes, propriétaire
  content_hash text NOT NULL,            -- sha256 du JSON canonique des quatre champs ci-dessus
  created_by   text NOT NULL,
  created_at   timestamptz NOT NULL,
  signed_by    text,
  signed_at    timestamptz,
  PRIMARY KEY (tenant_id, domain, version)
);
CREATE UNIQUE INDEX one_draft ON plane.definitions (tenant_id, domain) WHERE status = 'draft';

CREATE TABLE plane.gold_batches (
  batch_id           uuid PRIMARY KEY,
  tenant_id          text NOT NULL,
  domain             text NOT NULL,
  run_id             uuid NOT NULL,
  definition_version int  NOT NULL,
  content_hash       text NOT NULL,
  extract_ids        uuid[] NOT NULL,    -- les extractions épinglées par le build
  tests              jsonb NOT NULL,     -- [{name, severity, status, failures}]
  row_counts         jsonb NOT NULL,
  built_at           timestamptz NOT NULL,
  status             text NOT NULL CHECK (status IN ('draft','live','prev','discarded'))
);
```

### Runs, usage, événements

```sql
CREATE TABLE plane.runs (
  run_id           uuid PRIMARY KEY,
  tenant_id        text NOT NULL,
  kind             text NOT NULL CHECK (kind IN ('load','build')),
  connection_id    uuid,                 -- load
  domain           text,                 -- build
  target           text CHECK (target IN ('draft','live')),
  payload          jsonb NOT NULL,       -- jamais de secret
  depends_on       uuid[] NOT NULL DEFAULT '{}',
  status           text NOT NULL CHECK (status IN ('queued','running','succeeded','failed','cancelled')),
  step             text,
  attempts         int  NOT NULL DEFAULT 0,
  max_attempts     int  NOT NULL DEFAULT 5,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  cancel_requested boolean NOT NULL DEFAULT false,
  error_code       text,
  error_detail     text,
  requested_by     text NOT NULL,        -- sub du jeton, ou 'scheduler'
  trace_id         text,
  worker_id        text,
  heartbeat_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  started_at       timestamptz,
  finished_at      timestamptz
);
CREATE INDEX runs_claim ON plane.runs (next_attempt_at) WHERE status = 'queued';
CREATE INDEX runs_tenant ON plane.runs (tenant_id, created_at DESC);

CREATE TABLE plane.run_steps (
  run_id uuid, step text, status text, started_at timestamptz, finished_at timestamptz, detail jsonb,
  PRIMARY KEY (run_id, step)
);
CREATE TABLE plane.run_logs (
  run_id uuid, seq int, at timestamptz, level text, message text, data jsonb,
  PRIMARY KEY (run_id, seq)
);
CREATE TABLE plane.run_usage (
  run_id uuid PRIMARY KEY, tenant_id text NOT NULL,
  rows_in bigint, rows_out bigint, bytes_in bigint, bytes_out bigint, compute_ms bigint
);
CREATE TABLE plane.tenant_usage (
  tenant_id text, day date, runs int, compute_ms bigint, bytes_stored bigint,
  queries int, assistant_questions int,
  PRIMARY KEY (tenant_id, day)
);

CREATE TABLE plane.outbox (
  event_id        uuid PRIMARY KEY,
  tenant_id       text NOT NULL,
  type            text NOT NULL,
  payload         jsonb NOT NULL,
  status          text NOT NULL CHECK (status IN ('pending','delivered','dead')),
  attempts        int NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  delivered_at    timestamptz
);

CREATE TABLE plane.idempotency (
  tenant_id text, key text, response jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, key)
);                                       -- purgée après 24 h
```

En v1.1 s'ajoutent `plane.match_rules` et `plane.match_pairs` (rapprochement d'identité).

## Schémas Gold

| Schéma                        | Contenu                | Qui le lit                              |
| ----------------------------- | ---------------------- | --------------------------------------- |
| `g_<tenant>__<domain>`        | Gold en ligne          | `g_<tenant>_live` : lecteurs, Power BI  |
| `g_<tenant>__<domain>__draft` | Gold du brouillon      | `g_<tenant>_draft` : éditeurs et admins |
| `g_<tenant>__<domain>__prev`  | Lot en ligne précédent | Personne ; sert au retour arrière       |
| `g_<tenant>__<domain>__next`  | Publication en cours   | Personne ; existe le temps d'un build   |

Le commentaire du schéma porte l'identifiant du lot (`COMMENT ON SCHEMA … IS 'batch:<uuid>'`).

## Rôles Postgres

| Rôle               | Connexion            | Droits                                                                                                                                                           |
| ------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plane_owner`      | migrations seulement | Propriétaire de `plane.*` et des fonctions de rôles ; `CREATEROLE`. Seul `plane-admin migrate` s'en sert                                                         |
| `plane_api`        | oui                  | Lecture et écriture sur `plane.*` sauf DDL ; membre de chaque `g_<tenant>_live` et `g_<tenant>_draft`                                                            |
| `plane_worker`     | oui                  | Lecture et écriture sur `plane.*` ; crée, renomme et supprime les schémas Gold ; propriétaire du Gold                                                            |
| `plane_backup`     | oui                  | `pg_read_all_data` ; seul `plane-admin backup` s'en sert                                                                                                         |
| `g_<tenant>_live`  | non                  | `USAGE` et `SELECT` sur le schéma en ligne de chaque domaine du tenant                                                                                           |
| `g_<tenant>_draft` | non                  | `USAGE` et `SELECT` sur les schémas `__draft` du tenant                                                                                                          |
| `g_<tenant>_bi`    | oui                  | Membre de `g_<tenant>_live` et de `bi_readers` ; mot de passe remis à l'intégrateur pour Power BI ; créé à la demande                                            |
| `bi_readers`       | non                  | Groupe des rôles Power BI ; seul groupe que `pg_hba.conf` laisse entrer de l'extérieur ([installation](../../08-exploitation/installation.md#postgres-du-plane)) |

Aucun processus n'a `CREATEROLE`. Les rôles d'un tenant se créent et se suppriment par trois fonctions `SECURITY DEFINER` possédées par `plane_owner` : `plane.open_tenant_roles(tenant)`, `plane.create_bi_role(tenant, password)`, `plane.drop_tenant_roles(tenant)`. Elles refusent un tenant qui ne respecte pas `^t[a-z0-9]{11}$` avant de composer un nom ; `plane_api` et `plane_worker` n'ont que le droit de les exécuter.

`query_metric` ouvre une transaction en lecture seule, fait `SET LOCAL ROLE g_<tenant>_live` (ou `_draft`), fixe `statement_timeout = 10s` et `search_path` vide. Chaque bascule de schémas réécrit les droits des schémas touchés dans la même transaction ([publication Gold](../construction/publication-gold.md)).
