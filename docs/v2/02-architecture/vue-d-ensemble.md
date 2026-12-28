# Vue d’ensemble V2

Les deux plans et la porte unique restent. La V2 allonge le chemin de données à l’intérieur du plane.

```text
Navigateur
    │ session Better Auth
    ▼
Control plane  TanStack Start
    │ tRPC  ·  filtre organizationId
    │ JWT EdDSA 5 min
    ▼
Data plane
    ├── connexions  → Discover, puis Bronze Parquet
    ├── ontologie   → connaissance de domaine, Domain Discovery, puis mapping
    ├── rétention   → modèle tenant, définition brouillon
    ├── dbt         → Silver, Gold
    ├── Ossie       → contrat sémantique
    ├── signature   → publication
    ├── query_metric → chiffre cité
    ├── RAG         → documents, hors métrique
    └── Git         → définitions, plus tard ; ne publie pas
```

## Chemin d’un chiffre

1. Le LLM ou le dashboard demande une métrique et une période.
2. `query_metric` lit l’Ossie signé.
3. Le SQL s’exécute sur le Gold publié.
4. La réponse cite version, lot, fraîcheur, qualité.

## Chemin d’un document

1. La source est textuelle.
2. Le RAG indexe dans le tenant.
3. Le LLM reçoit des extraits.
4. Aucun montant ne sort de cette voie.

## Ce qui reste hors du SaaS

Lignes client, secrets de source, secrets Git, lac, Gold, Ossie brouillon, fichiers de définition, index RAG. Le control plane garde comptes, orgs, notifications, audit.
