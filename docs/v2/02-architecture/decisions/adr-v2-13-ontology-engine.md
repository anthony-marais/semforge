# ADR V2-13 — Ontology Engine

**Accepté.** L’ontologie de domaine est un contrat versionné. Le plane la valide avant de la servir. Une ontologie invalide est refusée. Rien n’est publié par cette validation.

## Contrat

Chaque pack porte `ontology.yaml`. Le schéma vit dans `contracts/schemas/ontology.schema.json`. Le glossaire d’entreprise vit dans `packs/glossary.yaml`, schéma `contracts/schemas/glossary.schema.json`.

Champs requis d’une ontologie : `id`, `version`, `domain`, `bounded_context`, `concepts`. Un concept porte `id`, `name`, `definition`, `kind` (`entity` | `time` | `concept`). Les ids de concepts, propriétés, relations et `metric_concepts` sont uniques dans le domaine. Une relation pointe vers des concepts existants.

## Identité

Une ontologie livrée s’identifie par domaine, version et `ontology_hash`. Le hash est le `canonical_hash` du modèle validé. `GET /v1/ontology/knowledge` expose cette identité. `published` reste `false`.

## Hors décision

Édition tenant de l’ontologie. Blast radius d’ontologie. Mapping. Signature. Génération d’Ossie depuis la seule ontologie. Un montant dans le modèle de connaissance.
