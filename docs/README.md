# Semforge — rework documentation

This documentation is the source of truth for the rebuild. `doc_rework/` remains the original snapshot. `graphisme/` remains the source of the visual assets.

The numbered pages below describe the running product. The V2 target, written on 27 December 2026, lives in [v2/](v2/README.md). Pages touched by V2 follow the code: several connectors, domain ontology after sources, mapping, several packs, signed Ossie, documentary RAG.

## Promise

Semforge is an end-to-end data platform. An organization connects sources, then reads the domain ontology and maps concepts to streams. dbt builds a medallion, and signed Apache Ossie models feed dashboards, PDF, Power BI, and the assistant. `saas_revenue` remains the proof pack: a European SaaS publisher can connect Postgres, Stripe, HubSpot, CSV, MySQL, or documents. The sponsor signs. Each read cites the signed version, freshness, and quality. The live recipe stays signed on `saas_revenue` 1.0.0. 1.1.0 opens as a draft; movements and NRR after signature. `ops_health` proves a second domain.

## Actual stack

- **Control plane**: TanStack Start, React 19, tRPC, Prisma, Better Auth. Not Next.js.
- **Data plane**: Python 3.12, FastAPI, Parquet, dbt + DuckDB, Postgres Gold, SeaweedFS.
- **Contracts**: OpenAPI, JSON schemas, token and event vectors.
- **Visual identity**: [01-produit/identite-visuelle.md](01-produit/identite-visuelle.md).

## Overview

[Structure, stack, and methodology](structure-et-methodologie.md) — repository map, layers, Setup vs Build, connector catalog.

## Reading order

1. [00-cadrage](00-cadrage/README.md) — why, scope, invariants, glossary
2. [01-produit](01-produit/README.md) — journey, roles, screens, brand
3. [02-architecture](02-architecture/README.md) — planes, repository, ADRs
4. [03-data-plane](03-data-plane/README.md) and [04-control-plane](04-control-plane/README.md)
5. [05-packs](05-packs/README.md), [pack.md](pack.md), [connecteur.md](connecteur.md), and [06-contrats](06-contrats/README.md)
6. [07-qualite](07-qualite/README.md), [08-exploitation](08-exploitation/README.md), [09-plan](09-plan/README.md)
7. [v2](v2/README.md) — V2 target: horizontal platform, ontology, dbt workshop, signed Ossie, LLM and reporting

## Conventions

- English in the README files, English in the code and identifiers. Detailed pages under `docs/` remain in French.
- **v1**: slices R0 to R8, expanded scope (dbt workshop, explain/reconcile, identity, calculated metrics, semantic diff, evidence file).
- **In the repository today**: MySQL, documents, ontology proposer, `ops_health` 1.0.0, Ossie, dbt-only Gold, signed LLM reads, documentary RAG, PBIP compiled from Ossie. The live recipe stays `saas_revenue` 1.0.0.
- Each page states what is being built, the proof, and what stays out.
