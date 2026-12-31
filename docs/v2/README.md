# Semforge V2 — cadrage

Ce dossier fige la vision V2 discutée le 27 décembre 2026, recadrée le 30 décembre 2026.

La V2 change la catégorie du produit. Semforge devient une plateforme data agnostique : n’importe quelle organisation, le plus de sources possible, une ontologie proposée depuis ces sources, un mapping, un médaillon dbt, un modèle signé, et une lecture citée des entités, records et métriques.

## Phrase produit

Semforge connecte les sources d’une organisation, propose une ontologie depuis ces sources, construit un médaillon, publie un modèle, et répond à toute question dont la réponse est dans ce modèle publié, avec lignée et citation. Un chiffre cité reste un chiffre signé.

## Lecture

1. [00-cadrage](00-cadrage/README.md) — promesse, écart avec la v1, invariants, glossaire
2. [01-produit](01-produit/README.md) — parcours, rôles, usages
3. [02-architecture](02-architecture/README.md) — plans, chaîne de connaissance, moteurs, décisions V2
4. [03-couches](03-couches/README.md) — connecteurs, ontologie, mapping, dbt, Gold, lecture, versioning Git ultérieur
5. [04-veille](04-veille/README.md) — NVIDIA, SereneDB, wickd, OGDA, nano-ontology, open-ontologies, Cube, talks ontologie et agents
6. [05-ecart](05-ecart/README.md) — ce que le dépôt actuel couvre déjà
7. [06-plan](06-plan/README.md) — ordre de reconstruction

## Statut

T1–T13 livrées. Le recadrage du 30 décembre 2026 retire les packs livrés, ouvre l’ontologie depuis les sources, et étend la lecture publiée. Le même jour, Domain Discovery devient un découpeur de métiers : une grosse base produit N mini DWH Gold, un par domaine retenu. Aucune dépendance externe de la veille n’est adoptée : on reprend les concepts, on n’embarque pas le code. Postgres Gold, signature et citation restent le contrat.

## Lien avec la v1

| Dossier                            | Rôle                                                      |
| ---------------------------------- | --------------------------------------------------------- |
| `docs/00-cadrage` … `docs/09-plan` | Pages v1, mises à jour là où le code V2 a changé le dépôt |
| `docs/v2/`                         | Produit cible V2 et suivi d’écart                         |
| `doc_rework/`                      | Photographie d’origine                                    |
