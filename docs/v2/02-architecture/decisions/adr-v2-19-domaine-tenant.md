# ADR V2-19 — Domaine tenant constructible

**Accepté.** Après Domain Discovery, un humain retient un domaine candidat. Semforge écrit alors le contrat de ce tenant : ontologie, modèle canonique, SQL dbt, Ossie. Les packs disque ne sont plus la porte d’activation.

## Place

Sources → Discover → Domain Discovery → humain retient → modèle tenant → Bind → Bronze → dbt → Ossie → signature.

Chaque client a ses sources. Aucun `canonical.yaml` unique ne décrit le métier de tous les tenants. Le fichier livré reste un exemple de forme. Le contrat vivant est celui du tenant, isolé par `tenant_id`.

## Contrat tenant

Un domaine retenu porte, dans le plane :

- ontologie : concepts, relations, streams
- modèle canonique : dimensions, faits, grain, attributs
- SQL dbt : staging depuis Bronze, Gold nommé par le canonique
- Ossie : datasets et métriques `count`, `count_distinct`, `sum`
- hash de chaque artefact

Le moteur est déterministe. Il n’invente pas les règles MRR, NRR, essai, pause, HT/TTC. Un LLM ne produit aucun chiffre. Une métrique métier n’entre au catalogue signé que si sa formule Ossie est écrite, relue, puis signée.

## Activation

`POST /v1/ontology/domains/retain` retient un candidat du dernier run. Le plane compile le modèle, active le domaine, ouvre le brouillon. `installable` devient vrai seulement après cette rétention. Rien n’est publié.

`PUT /v1/domains/{domain}` n’exige plus un pack `RELEASED` lorsqu’un modèle tenant existe.

Les packs disque restent lisibles pour un domaine déjà signé qui n’a pas encore de modèle tenant. Setup ne s’en sert plus comme porte d’entrée.

## Lecture

`query_metric` lit l’Ossie tenant signé et exécute l’expression sur le Gold du domaine. Live sans signature : refus. Brouillon pour un lecteur : refus. Un domaine sans métrique retenue n’affiche aucun montant.

## Hors décision

LLM de nommage. Génération de règles métier sans relecture. Zero-ETL pour un montant. Activation automatique. Publication sans signature. Édition libre d’ontologie hors du brouillon retenu.
