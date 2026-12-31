# ADR V2-10 — Ontologie en amont

**Accepté, puis précisé par [ADR V2-21](adr-v2-21-ontologie-depuis-sources.md).** L’ontologie métier est le Canonical Knowledge Model. Le moteur la propose depuis les sources. Un humain retient. Elle décrit concepts, relations, hiérarchies, contraintes et glossaire.

Dans l’atelier, cette ontologie se lit juste après la connexion et la découverte des sources. Le proposeur qui lit le catalogue source est le Mapping Engine. Il rapproche les sources de l’ontologie. Il ne définit pas le métier.

Trois modèles restent distincts : ontologie, modèle dimensionnel, Semantic Layer. L’ontologie n’engendre pas Ossie toute seule. Les règles de calcul (HT/TTC, remises, reconnaissance) restent dans le pack et la signature.

V2-02 tient : l’ontologie propose, l’humain active, la signature publie. V2-15 est réécrit : la construction d’ontologie part du domaine, plus des seules sources.
