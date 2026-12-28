# ADR V2-14 — Blast radius d’ontologie

**Accepté.** Un changement d’ontologie se lit comme une liste d’objets touchés. Cette liste ne publie pas. Le live reste inchangé.

## Calcul

`ontology_blast_radius(domaine, version_source, version_cible)` compare deux ontologies validées du même domaine. Il liste concepts, relations, concepts de métrique, attentes de contrat et règles ajoutés, retirés ou modifiés.

Les objets touchés suivent les ids déjà présents dans le dépôt : sujets de mapping, attentes de contrat, métriques de pack et d’Ossie, modèles dbt propres à une version, hints d’agent, correspondances de glossaire. Les modèles dbt et Ossie ne portent pas d’id de concept. Le calcul n’invente pas ce lien.

Deux versions identiques donnent `changed: false` et des listes vides.

## Lecture

`GET /v1/ontology/blast-radius` sert le calcul sans définition tenant. Check lit le même calcul entre la version signée et la version brouillon. `published` reste `false`.

## Hors décision

Édition tenant de l’ontologie. Inclusion de `ontology_hash` dans `content_hash`. Mapping. Signature. Génération d’Ossie. Un montant dans la liste.
