# Structure du code

Un paquet par capacité ([ADR 08](../02-architecture/decisions/adr-08-code-par-capacite.md)). Dans chaque capacité : `api.py` (routeur), `service.py` (cas d'usage), `store.py` (SQL filtré par tenant). Un fichier de plus n'apparaît que s'il a un rôle à lui.

## Arborescence

```text
data-plane/
├── pyproject.toml
├── src/data_plane/
│   ├── app.py                fabrique FastAPI : routeurs, middleware trace et erreurs
│   ├── worker.py             boucle : runs, battement de cœur, planificateur, outbox, contrôles d'exploitation
│   ├── cli.py                plane-admin ([commandes](../08-exploitation/README.md#plane-admin))
│   ├── core/
│   │   ├── config.py         Settings depuis l'environnement, contrôles de placement
│   │   ├── auth.py           vérification du jeton, contexte de l'appelant
│   │   ├── policy.py         matrice action × rôle, dépendance require(action)
│   │   ├── tenant.py         validation du tenant, noms dérivés (préfixe, schémas, rôles)
│   │   ├── db.py             pool psycopg, transactions, SET LOCAL ROLE
│   │   ├── storage.py        stockage objet (S3, local), clés préfixées, URL signées
│   │   ├── secrets.py        AES-256-GCM des secrets, HMAC des colonnes sensibles
│   │   ├── trace.py          traceparent, contexte, journaux JSON, filtre de secrets
│   │   ├── errors.py         catalogue des codes, PlaneError, rendu HTTP
│   │   └── ids.py            UUID v7
│   ├── tenants/              api.py · service.py · store.py
│   ├── connections/          api.py · service.py · store.py
│   ├── extract/
│   │   ├── connectors/       base.py · postgres.py · stripe.py · csv.py (hubspot.py en v1.1)
│   │   ├── land.py           Parquet → lac, manifeste, ligne plane.extracts
│   │   ├── gate.py           contrôles d'acceptation
│   │   ├── sensitive.py      hachage des colonnes sensibles
│   │   └── service.py        exécution d'un run load
│   ├── runs/
│   │   ├── api.py · service.py · store.py
│   │   ├── queue.py          prise, battement de cœur, reprise, annulation
│   │   ├── executor.py       aiguille un run vers extract ou build
│   │   ├── scheduler.py      rafraîchissements dus
│   │   ├── outbox.py         livraison des événements
│   │   └── usage.py          compteurs
│   ├── packs/
│   │   ├── api.py · store.py
│   │   ├── registry.py       chargement et validation des packs de l'image
│   │   ├── detect.py         propositions par signatures
│   │   ├── activation.py     activer, désactiver, planifier
│   │   └── matching.py       rapprochement d'identité, paires (v1.1)
│   ├── build/
│   │   ├── project.py        assemble le projet dbt jetable
│   │   ├── dbt.py            lance dbt, lit run_results.json
│   │   ├── export.py         Silver et rejets vers le lac
│   │   ├── publish.py        __next, droits, bascule, retour arrière
│   │   └── service.py        exécution d'un run build
│   ├── semantic/
│   │   ├── api.py · store.py
│   │   ├── ossie.py          lecture et validation Ossie
│   │   ├── engine.py         moteur maison : Ossie → SQL Postgres
│   │   ├── definitions.py    brouillon, empreinte, signature, versions
│   │   └── query.py          query_metric
│   ├── assistant/            api.py · intent.py · rules.py · model.py · tools.py · compose.py
│   ├── exports/              api.py · reports.py · pbip.py
│   ├── status/               api.py · status.py · lineage.py · ops.py (contrôles d'exploitation)
│   └── install/              render.py · templates/
├── packs/saas_revenue/1.0.0/ voir 05-packs ; une version publiée ne change plus
├── dbt/                      socle dbt partagé
├── migrations/               SQL numérotés
├── Dockerfile                une image : plane-api, plane-worker, plane-admin
└── tests/
    ├── unit/                 services, moteur, intentions, sans Docker
    ├── integration/          Postgres + stockage local ou SeaweedFS
    ├── packs/                dbt build sur fixtures, par pack
    └── attack/               suite d'attaque
```

## Règles d'import

Contrats import-linter, vérifiés en CI :

1. `core` n'importe aucune capacité.
2. Une capacité n'importe pas le `store` d'une autre ; elle appelle son `service`.
3. Seuls les `api.py` et `app.py` importent FastAPI.
4. Seuls `extract/connectors/` importent dlt ; seul `build/` lance dbt et ouvre DuckDB en écriture.
5. Aucun module n'importe `boto3` hors de `core/storage.py`.

## Une interface seulement s'il y a deux implémentations

| Interface       | Implémentations                                                  |
| --------------- | ---------------------------------------------------------------- |
| `ObjectStorage` | S3 (SeaweedFS, tout S3) ; dossier local pour les tests unitaires |
| `IntentModel`   | Modèle via API compatible OpenAI ; routeur par règles            |
| `Connector`     | Postgres, Stripe, CSV (HubSpot ensuite)                          |

Le reste est du code direct.

## Dépendances

| Usage              | Bibliothèque                                       |
| ------------------ | -------------------------------------------------- |
| API                | FastAPI, Uvicorn, Pydantic v2                      |
| Base               | psycopg 3 (pool)                                   |
| Jeton, chiffrement | PyJWT avec `cryptography` (Ed25519, AES-GCM, HKDF) |
| Extraction         | dlt (`sql_database`, `rest_api`), pyarrow          |
| Transformation     | dbt-core, dbt-duckdb, duckdb                       |
| Stockage objet     | boto3 (URL signées, opérations S3)                 |
| Divers             | PyYAML, jsonschema, httpx                          |
| Optionnel          | sentry-sdk (si `SENTRY_DSN`)                       |
| Développement      | pytest, ruff, mypy, import-linter                  |

Retirés : pyiceberg, kafka-python, pandas, client OpenMetadata, SQLite. Versions épinglées dans `uv.lock`.

## Repères de taille

| Capacité   | Repère (lignes, hors tests) |
| ---------- | --------------------------- |
| `core`     | ≤ 1 200                     |
| `extract`  | ≤ 1 500                     |
| `build`    | ≤ 1 000                     |
| `semantic` | ≤ 1 500                     |
| Autres     | ≤ 600 chacune               |

Total visé : 8 000 à 10 000 lignes. Un dépassement n'est pas une faute ; c'est un signal à regarder en revue.
