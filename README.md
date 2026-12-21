# Semforge

Semforge is an end-to-end data platform. Disparate sources become signed reads: connect, propose a pack, Bronze, build, Gold, signature, then dashboard, PDF, Power BI, and assistant. Today an integrator connects Postgres, Stripe, HubSpot, or CSV. The SaaS revenue pack is the first activation. Recette live stays signed on `saas_revenue` 1.0.0. Pack 1.1.0 opens as a draft; movements and NRR appear after a 1.1.0 signature.

A figure leaves the data plane only through `query_metric`. The SQL editor and the pack proposer never write an amount.

## Stack

| Layer         | Technologies                                                |
| ------------- | ----------------------------------------------------------- |
| Control plane | TanStack Start, React 19, tRPC, Prisma, Better Auth         |
| Data plane    | Python 3.12, FastAPI, Parquet, Postgres Gold, SeaweedFS     |
| Sources       | Connector contract: Postgres, Stripe, HubSpot, CSV          |
| Packs         | Released `saas_revenue` 1.0.0 and 1.1.0 plus a tenant draft |

## Quick start

```bash
make up
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Atelier login lives in the local seed, not in this README.

The recette example is documented in [examples/editeur-saas](examples/editeur-saas/README.md). The oracle stays in `recette/editeur-saas`.

```bash
make recette
```

## Product screens

Home, Sources, Packs, Domains, Atelier, Catalog, Monitor, Reports, Assistant.

Readers see Home, Catalog, Reports, Assistant and the signed domain. Sources, drafts and the atelier stay with integrator, admin and owner.

## Documentation

| Document                                                 | Description                    |
| -------------------------------------------------------- | ------------------------------ |
| [docs/README.md](docs/README.md)                         | Product and architecture notes |
| [docs/connecteur.md](docs/connecteur.md)                 | Connector contract             |
| [docs/pack.md](docs/pack.md)                             | Pack format                    |
| [examples/editeur-saas](examples/editeur-saas/README.md) | Recette example                |

## Commands

| Command             | Description                                    |
| ------------------- | ---------------------------------------------- |
| `make up`           | Start atelier services                         |
| `make recette`      | Empty tenant to signed MRR equal to the oracle |
| `npm run dev`       | Start the app                                  |
| `npm run lint`      | Oxlint                                         |
| `npm run typecheck` | Type check                                     |

## License

See [LICENSE](./LICENSE). The source is published for review. All rights reserved.
