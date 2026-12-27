# ADR V2-04 — dbt, seul médaillon

**Accepté pour cadrage.** Bronze, Silver et Gold sortent de dbt. Plus de calculateur Python parallèle. Le RAG s’ajoute seulement pour les sources documentaires. Le chemin unique reste : sources → Bronze → dbt → Gold → `query_metric`.
