# Semforge V2 — cadrage

Ce dossier fige la vision V2 discutée le 27 décembre 2026. Les tranches T1–T9 sont livrées dans le code. La suite T10–T13 ferme l’écart restant : lectures multi-domaines, reporting BI sur Ossie, docs alignées, CI plane.

La V2 change la catégorie du produit. Semforge devient une plateforme horizontale : n’importe quelle organisation, le plus de sources possible, une ontologie métier par domaine lue juste après connexion, un mapping vers ces sources, un médaillon dbt, des modèles sémantiques Apache Ossie signés, lus par les LLM et les outils de reporting.

## Phrase produit

Semforge accueille une organisation, connecte ses sources, lit l’ontologie de domaine, mappe les concepts vers ces sources, construit un médaillon, et publie des modèles sémantiques Ossie signés. Les outils de reporting et les LLM lisent ces modèles. Un chiffre cité reste un chiffre signé.

## Lecture

1. [00-cadrage](00-cadrage/README.md) — promesse, écart avec la v1, invariants, glossaire
2. [01-produit](01-produit/README.md) — parcours, rôles, usages
3. [02-architecture](02-architecture/README.md) — plans, chaîne de connaissance, moteurs, décisions V2
4. [03-couches](03-couches/README.md) — connecteurs, ontologie, mapping, dbt, Gold, lecture, versioning Git ultérieur
5. [04-veille](04-veille/README.md) — NVIDIA, SereneDB, wickd, OGDA, nano-ontology, open-ontologies, Cube
6. [05-ecart](05-ecart/README.md) — ce que le dépôt actuel couvre déjà
7. [06-plan](06-plan/README.md) — ordre de reconstruction

## Statut

T1–T9 livrées et prouvées. T10–T13 ferment l’écart de lecture, de BI, de documentation et de CI. `saas_revenue` reste l’oracle. Aucune dépendance externe de la veille n’est adoptée : on reprend les concepts, on n’embarque pas le code. Postgres Gold et `query_metric` restent le contrat.

## Lien avec la v1

| Dossier                            | Rôle                                                      |
| ---------------------------------- | --------------------------------------------------------- |
| `docs/00-cadrage` … `docs/09-plan` | Pages v1, mises à jour là où le code V2 a changé le dépôt |
| `docs/v2/`                         | Produit cible V2 et suivi d’écart                         |
| `doc_rework/`                      | Photographie d’origine                                    |
