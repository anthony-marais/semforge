# ADR V2-23 — Lignée de bout en bout

**Accepté.** La lignée relie chaque réponse publiée à la source, au mapping, au modèle et au lot. Elle n’est plus un graphe d’atelier seulement.

## Niveaux

1. Source : connecteur, stream, extract, lot Bronze
2. Mapping : claim, concept, propriété, confiance, décision d’identité
3. Modèle : staging, Silver, Gold, colonne
4. Publication : définition, hash, signature, lot Gold
5. Réponse : entité, dimension ou agrégat → objet publié → colonne → Bronze → source

## Lecture

L’intégrateur lit le DAG complet. Le lecteur lit seulement la lignée de la réponse qu’il a obtenue. Un changement d’ontologie ou de mapping liste les nœuds de lignée touchés. Le live ne bouge pas avant signature.

## Hors décision

Export OpenLineage. Service de catalogue tiers.
