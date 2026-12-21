# Pourquoi reconstruire

Semforge est une plateforme data de bout en bout. Les sources disparates deviennent des lectures signées. Aujourd’hui le pack revenus SaaS est la première activation. La reconstruction repart de zéro dans ce dépôt TanStack Start. L’ancien Semforge n’est pas porté : ni `data-plane/`, ni `recette/`, ni les chemins parallèles (Iceberg, Kafka, Silver pandas, règles Python à côté du pack).

## Ce qui ne change pas

- Deux plans, deux bases, une seule porte.
- Un chiffre sort de `query_metric` sur le Gold.
- L’IA ne produit jamais un chiffre.
- Le Bronze est fidèle et rejouable ; les tests bloquent avant publication ; le retour arrière existe.
- Le plane possède les données et les secrets de source.

## Ce qui change dans ce dépôt

- Control plane : TanStack Start à la place de Next.js.
- Un seul chemin de données : Parquet → dbt/DuckDB → Postgres Gold.
- Règles métier dans le SQL du pack et les paramètres signés.
- Gold reconstruit en entier ; signer publie le brouillon.
- Un identifiant de tenant immuable.
- Le marketing générique, les leads, les crédits, le chat générique et le billing SaaS sortent. Un site marketing Semforge les remplace.
- v1 élargie : atelier dbt en lecture, explain/reconcile, registre d’identité, métriques calculées, diff sémantique, dossier de preuve de l’assistant.
- Identité visuelle Semforge (sombre par défaut, Geist, éclat rare).

## Preuve

Un lecteur suit le parcours et les tranches dans `docs/` sans ouvrir `doc_rework/` ni `graphisme/`.

## Dehors

LTV, CAC, IDE dbt auteur, facturation Semforge, site client.
