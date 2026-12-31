# ADR V2-17 — Domain Discovery depuis la source

**Accepté, puis précisé par [ADR V2-24](adr-v2-24-domain-discovery-metier.md).** Après `discover`, Domain Discovery propose des domaines candidats depuis le catalogue source. Un humain retient. Un mapping n’active rien. Rien n’est publié. Le Bronze se charge ensuite, avant de construire.

## Place

Sources → Discover → Domain Discovery → humain retouche → humain retient → modèle tenant → Bind → Bronze → dbt → Ossie → signature.

Discovery lit le catalogue de la source : streams, colonnes, types, clés primaires, clés étrangères. Elle ne copie pas les lignes. Voir [ADR V2-19](adr-v2-19-domaine-tenant.md) pour la rétention et le contrat tenant.

Le Bronze reste la copie figée pour dbt, la vérification d’identité sur les valeurs, le Gold et la signature. Un chiffre ne se lit pas sur la source live.

## Sorties

Une liste, jamais un montant :

- `domain_candidates` : domaines métier groupés depuis les streams. Chaque candidat porte un `id`, un nom, types, propriétés, identifiants, relations, mappings, questions exemples, confiance entière, provenance, `evidence`.

`pack_candidates` reste vide. Aucun pack livré n’est proposé.

Un domaine candidat n’est retenable qu’après le geste humain **Retenir ce domaine**. Avant cela, il ne crée pas de Gold. Avant rétention, l’humain peut renommer, scinder, fusionner, déplacer un stream.

## Règles

Moteur déterministe d’abord. Entrée : profils du catalogue `discover`, y compris PK et FK. Les streams se groupent en domaines candidats. Une clé hub partagée n’unit pas les métiers.

Un LLM local peut nommer et proposer une scission, en brouillon. Sans modèle, les candidats déterministes restent. Voir [ADR V2-24](adr-v2-24-domain-discovery-metier.md).

Les claims portent `status`, `evidence`, `provenance` et `confidence`. Catalogue présent, Bronze absent : statut `draft`, le proposeur ne plante pas. Bronze présent : un claim peut passer `verified`.

`same` / `narrower` / `unresolved` restent ceux du mapping. Discovery ne fusionne pas d’identifiants.

## Lecture

`POST /v1/ontology/runs` écrit `domain_candidates` avec le run. `GET /v1/ontology` les relit. Setup · Ontology · Mapping montre les candidats dès qu’une source est découverte. **Retenir ce domaine** compile le modèle tenant. Setup · Lier charge Bronze avant Construire.

## Hors décision

Édition tenant d’ontologie hors brouillon retenu. Activation automatique. Un chiffre dans la sortie. Code NVIDIA dans le dépôt. Zero-ETL pour un montant. LLM qui découpe seul ou qui publie.
