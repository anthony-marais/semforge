# Dépôt

Un dépôt, deux applications, des contrats. Le control plane reste dans l’arborescence TanStack actuelle (`src/`, `components/`, `trpc/`, `lib/`, `prisma/`), pas dans un dossier `control-plane/`.

```text
src/, components/, trpc/, lib/, prisma/   control plane
data-plane/                              FastAPI, worker, dbt, packs
contracts/                               OpenAPI, schémas, vecteurs
deploy/atelier/                          Compose
recette/editeur-saas/                    générateur, oracles
docs/                                    cette documentation
graphisme/                               marque, favicon, planches
doc_rework/                              photographie d’origine
Makefile
```

Outils : npm (Node 22), uv (Python 3.12), Docker Compose, make.
