# ADR V2-24 — Domain Discovery découpe les métiers

**Accepté.** Domain Discovery découpe le catalogue source en domaines métier candidats. Un LLM local peut nommer et proposer une scission, en brouillon. Un humain retient, scinde, fusionne ou renomme. Rien n’est publié seul.

Cette décision précise [ADR V2-17](adr-v2-17-domain-discovery.md). Le moteur déterministe reste la base. Le LLM n’est pas le découpeur.

## Place

Sources → Discover (streams, colonnes, types, PK, FK) → Domain Discovery → humain retouche → humain retient → modèle tenant → Bind → Bronze → dbt → Gold étoile du domaine → Ossie relu → signature.

Une grosse base unique porte souvent plusieurs métiers. `customer_id` relie ventes, factures et tickets. Cette clé est une référence partagée. Elle ne fusionne pas les domaines.

## Catalogue

Discover lit le catalogue : streams, colonnes, types, clés primaires, clés étrangères. Il ne copie pas les lignes. CSV, Stripe et les sources sans contrainte restent sans FK. Discovery retombe alors sur les colonnes `*_id`.

## Découpage déterministe

1. Les FK du catalogue d’abord, les colonnes `*_id` en repli.
2. Une clé présente dans trop de streams devient une référence partagée. Elle n’unit pas les métiers.
3. Chaque candidat porte `evidence` : pourquoi ces streams sont ensemble.
4. Tables internes, tables de référence et tables isolées restent visibles.

Le LLM local, s’il est branché, reçoit ces îlots. Il propose un nom, une définition, éventuellement une scission. Le code refuse un stream inventé, un nom vide, un chiffre. Sans URL de modèle, les candidats restent nommés `discovered_*`. L’humain peut quand même retoucher et retenir.

## LLM

Deux usages, deux portes :

- L’assistant lit le modèle **signé**. Voir invariant 16 et [ADR V2-22](adr-v2-22-lecture-modele-publie.md).
- Discovery voit seulement le catalogue Discover. Jamais les lignes Bronze. Jamais un montant.

Le runtime est local, compatible OpenAI : Ollama en atelier, vLLM plus tard. `DISCOVERY_MODEL_URL` est distinct de `ASSISTANT_MODEL_URL`. CI et recette tournent sans modèle. Une réponse hors schéma est ignorée.

Le catalogue client ne part pas chez un fournisseur externe par défaut.

## Humain

Avant rétention, l’intégrateur peut renommer un candidat, déplacer un stream, scinder ou fusionner. Ces gestes écrivent un brouillon de candidats. Ils n’activent pas. **Retenir ce domaine** compile le modèle tenant.

## Gold de domaine

Un domaine retenu compile un mini entrepôt : faits, dimensions, grain, tables de référence de **ce** domaine. Les tables d’un autre métier n’entrent pas. dbt reste le seul calculateur. Les formules métier restent un brouillon Ossie relu, puis signé. Voir invariant 21.

## Glossaire

Après deux domaines retenus, une correspondance `same` / `narrower` / `unresolved` peut relier `Customer` Ventes et `Customer` Support. Elle ne fusionne ni les Gold ni les identifiants. Voir invariant 22.

## Lecture

Toute lecture publiée exige le domaine. Un oubli est refusé. Le premier domaine signé par ordre alphabétique n’est plus un repli.

## Hors décision

LLM qui calcule. Text-to-SQL. Activation automatique. Publication sans signature. OWL/RDF comme Gold. Envoi du catalogue client vers un LLM externe par défaut. Versioning Git.
