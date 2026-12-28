# ADR V2-17 — Domain Discovery depuis la source

**Accepté.** Après `discover`, Domain Discovery propose des domaines candidats depuis le catalogue source. Un humain retient. Un mapping n’active rien. Rien n’est publié. Le Bronze se charge ensuite, avant de construire.

## Place

Sources → Discover → Domain Discovery → humain retient → modèle tenant → Bind → Bronze → dbt → Ossie → signature.

Discovery lit le catalogue de la source : streams, colonnes, types. Elle ne copie pas les lignes. Voir [ADR V2-19](adr-v2-19-domaine-tenant.md) pour la rétention et le contrat tenant.

Le Bronze reste la copie figée pour dbt, la vérification d’identité sur les valeurs, le Gold et la signature. Un chiffre ne se lit pas sur la source live.

## Sorties

Deux listes, jamais un montant :

- `pack_candidates` : reconnaissance d’un motif déjà livré. Ce n’est plus la porte d’activation.
- `domain_candidates` : domaines groupés depuis les streams. Chaque candidat porte un `id` provisoire, concepts, relations, streams, confiance entière, provenance.

Un domaine candidat n’est retenable qu’après le geste humain **Retenir ce domaine**. Avant cela, il ne crée pas de Gold.

## Règles

Moteur déterministe, sans LLM. Entrée : profils du catalogue `discover`. Colonnes d’identifiant, layouts, hints. Les streams se groupent en domaines candidats.

Les claims portent `status`, `evidence`, `provenance` et `confidence`. Catalogue présent, Bronze absent : statut `draft`, le proposeur ne plante pas. Bronze présent : un claim peut passer `verified`.

`same` / `narrower` / `unresolved` restent ceux du mapping. Discovery ne fusionne pas d’identifiants.

## Lecture

`POST /v1/ontology/runs` écrit `domain_candidates` avec le run. `GET /v1/ontology` les relit. Setup · Ontology · Mapping montre les candidats dès qu’une source est découverte. **Retenir ce domaine** compile le modèle tenant. Setup · Lier charge Bronze avant Construire.

## Hors décision

Édition tenant d’ontologie hors brouillon retenu. LLM de nommage. Activation automatique. Un chiffre dans la sortie. Code NVIDIA dans le dépôt. Zero-ETL pour un montant.
