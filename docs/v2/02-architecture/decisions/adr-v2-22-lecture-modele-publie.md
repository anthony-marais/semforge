# ADR V2-22 — Lecture du modèle publié

**Accepté.** Après signature, une question dont la réponse est dans le Gold publié peut être lue. Trois portes, un Gold :

- `lookup_entity` : une fiche, ses propriétés, ses liens
- `query_records` : filtre, dimension, top, période
- `query_metric` : un agrégat signé

Le LLM classe l’intention. Le code lit. La réponse cite version et lignée. Une question sans réponse dans le modèle est refusée.

## Interdit

Text-to-SQL. Lecture Bronze ou source live. Montant RAG. Repli vers une métrique par défaut. Agent qui calcule.

## Hors décision

Explorateur d’atelier. SQL libre lecteur. Helix Analyst comme runtime.
