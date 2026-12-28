# ADR V2-18 — Modèle canonique nommé

**Accepté.** Le modèle canonique dimensionnel traduit les concepts de l’ontologie en dimensions et faits pour le calcul. Il reste distinct de l’ontologie. Rien n’est publié par cette lecture.

## Deux objets

- Canonical Knowledge Model = ontologie. Elle dit ce qu’est un compte.
- Modèle canonique dimensionnel = traduction pour le calcul (`dim_*`, `fact_*`).

Le modèle canonique ne fusionne pas les identifiants. HT/TTC restent dans les paramètres signés. Le modèle ne contient aucun montant.

## Contrat

Le contrat vivant est celui du tenant, compilé à la rétention d’un domaine candidat. Voir [ADR V2-19](adr-v2-19-domaine-tenant.md).

Chaque objet porte `id`, `kind` (`dimension` | `fact`), `concept`, `grain`, `attributes`, `dbt_model`, `ossie_dataset`.

Le plane refuse un concept inconnu, un modèle dbt absent, un dataset Ossie absent, un id dupliqué, un montant.

Un `canonical.yaml` livré reste un exemple de forme. Il n’est plus le plafond du produit.

## Identité

Un modèle canonique tenant s’identifie par domaine, version et `canonical_hash`. `GET /v1/ontology/knowledge` expose ce modèle à côté de l’ontologie. `published` reste `false`.

## Hors décision

Fusion silencieuse d’identités. LLM de nommage. Un chiffre dans le modèle canonique.
