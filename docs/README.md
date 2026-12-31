# Semforge — rework documentation

This documentation is the source of truth for the rebuild. `doc_rework/` remains the original snapshot. `graphisme/` remains the source of the visual assets.

The numbered pages below describe the running product. The V2 target, written on 27 December 2026 and recadré on 30 December 2026, lives in [v2/](v2/README.md). Pages touched by V2 follow the code: several connectors, domain ontology from sources, mapping, tenant models, signed Ossie, documentary RAG.

## Promise

Semforge is an end-to-end data platform. An organization connects sources. The engine proposes an ontology from those sources. A human retains. dbt builds a medallion, and a signed model feeds dashboards, PDF, Power BI, the assistant, and the explorer. Each read cites the signed version, freshness, quality, and lineage. The live recipe discovers a domain, retains it, builds, signs, and reads a cited answer.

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
- **In the repository today**: MySQL, documents, ontology proposed from sources, tenant medallion, Ossie, dbt-only Gold, signed LLM and explorer reads, documentary RAG, PBIP compiled from Ossie.
- Each page states what is being built, the proof, and what stays out.
