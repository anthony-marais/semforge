<p align="center">
  <img src="graphisme/linkedin/banniere.png" alt="Semforge — Data products with semantics you own." width="100%">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/marque/lockup-couleur-sombre.svg">
    <img src="public/marque/lockup-couleur.svg" alt="Semforge" width="220">
  </picture>
</p>

# Semforge

**Still in development.** Semforge runs locally, with an end-to-end recipe. It is not a finished product, and it is not a client deployment.

Semforge is a data platform. It is useful when several sources describe the same activity and the figures do not match. Billing says one thing, the product database says another, the CRM says a third. Semforge connects those sources, fixes a business definition, and publishes a metric only after it is signed.

`saas_revenue` remains the proof pack. A publisher can connect Postgres, MySQL, Stripe, HubSpot, CSV, or documents. Semforge computes signed metrics from written choices. The dashboard, PDF, Power BI, and assistant then read the same version. `ops_health` is a second published pack.

## What Semforge does

1. **Connect the sources.** Postgres, MySQL, Stripe, HubSpot, CSV, and documents. HubSpot is mainly used to match companies. Documents feed the documentary RAG.
2. **Read the domain ontology.** After Bronze, Semforge shows domain concepts, then maps streams onto those concepts. Calculation rules are written, versioned, then signed.
3. **Publish only after signature.** A draft can be compared with the figure already live. Nothing is published without that signature.
4. **Read a cited figure.** Each amount states its definition, version, freshness, and quality. You can trace it back to the source.

## Where the AI sits

The assistant is there to ask a question in ordinary language, for example the MRR for a given month.

The language model **does not calculate** the figure. It understands the question. The code then reads the signed amount and composes the answer. If the figure cannot be cited with its definition, version, and quality, the assistant stops.

A local model can be connected. A rules mode remains available, including for tests.

## Current state

This repository shows a platform under construction:

- the path from sources to build, signature, and read works in the workshop;
- the reference recipe stays signed on `saas_revenue` 1.0.0;
- pack 1.1.0 opens as a draft; movements and NRR appear in live reads only after a 1.1.0 signature;
- `ops_health` is published as a second pack;
- there is no signed MRR at a real client yet.

Out of scope for now: LTV, CAC, free SQL for readers, Semforge billing, a second business pack in client production.

## Stack

| Layer       | Technologies                                                    |
| ----------- | --------------------------------------------------------------- |
| Application | TanStack Start, React 19, tRPC, Prisma, Better Auth             |
| Data plane  | Python 3.12, FastAPI, Parquet, dbt, DuckDB, Postgres, SeaweedFS |
| Sources     | Postgres, MySQL, Stripe, HubSpot, CSV, documents                |
| Assistant   | Optional local model, rules mode, reads of signed metrics       |

## Run locally

Requirements: Docker, Node.js 22, Python 3.12, `uv`.

```bash
make up
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Workshop credentials stay in the local seed.

Manual start, without Make: [docs/08-exploitation/demarrer-manuellement.md](docs/08-exploitation/demarrer-manuellement.md).

The recipe loads a fictional company, builds, signs, then checks MRR against an oracle computed outside the pipeline:

```bash
make recette
```

Details: [examples/editeur-saas](examples/editeur-saas/README.md).

## Screens

Home, Sources, Packs, Domains, Workshop, Catalog, Tracking, Reports, Assistant.

A reader sees Home, Catalog, Reports, Assistant, and the signed domain. Sources, drafts, and the workshop stay reserved for the integrator, admin, and owner.

## Brand

<p align="center">
  <img src="public/icon-512.png" alt="Semforge symbol" width="96">
</p>

The logo is a lockup: four bars, the last one carrying the gradient, plus the word Semforge. Master files live in [`graphisme/`](graphisme/systeme.md).

| File                                                                                 | Use                                 |
| ------------------------------------------------------------------------------------ | ----------------------------------- |
| [`public/marque/lockup-couleur.svg`](public/marque/lockup-couleur.svg)               | Lockup on a light background        |
| [`public/marque/lockup-couleur-sombre.svg`](public/marque/lockup-couleur-sombre.svg) | Lockup on a dark background         |
| [`public/icon-512.png`](public/icon-512.png)                                         | Symbol, background `#101013`        |
| [`public/favicon.svg`](public/favicon.svg)                                           | Favicon                             |
| [`graphisme/linkedin/banniere.png`](graphisme/linkedin/banniere.png)                 | Banner                              |
| [`graphisme/planches/usage.png`](graphisme/planches/usage.png)                       | Usage board, light and dark grounds |

<p align="center">
  <img src="graphisme/planches/usage.png" alt="Semforge usage board, dark and light backgrounds" width="100%">
</p>

## Documentation

| Document                                                               | Content                       |
| ---------------------------------------------------------------------- | ----------------------------- |
| [docs/README.md](docs/README.md)                                       | Promise, stack, reading order |
| [docs/structure-et-methodologie.md](docs/structure-et-methodologie.md) | Architecture and method       |
| [docs/connecteur.md](docs/connecteur.md)                               | Connector contract            |
| [docs/pack.md](docs/pack.md)                                           | Business pack format          |
| [examples/editeur-saas](examples/editeur-saas/README.md)               | SaaS publisher recipe         |

## Commands

| Command             | Role                                                      |
| ------------------- | --------------------------------------------------------- |
| `make up`           | Start workshop services                                   |
| `make recette`      | Go from an empty tenant to signed MRR equal to the oracle |
| `npm run dev`       | Start the application                                     |
| `npm run lint`      | Oxlint                                                    |
| `npm run typecheck` | Type check                                                |

## License

See [LICENSE](./LICENSE). The code is published to be read. All rights reserved.
