# ADR V2-15 — Mapping Engine explicable

**Accepté.** Chaque claim de mapping dit pourquoi il est proposé. Un mapping n’active rien. Rien n’est publié.

## Claim

Un claim porte `status`, `evidence`, `provenance` et `confidence`. La provenance nomme connecteur, stream, hint, méthode et présence Bronze. La confiance est un entier de 0 à 100. Ce n’est pas un montant.

Les règles sont déterministes : hint dans le nom du stream, colonnes, score de liaison déjà calculé, Bronze présent ou absent. Aucun LLM.

## Lecture

Les runs déjà stockés sont complétés à la lecture si `provenance` ou `confidence` manque. Setup · Ontology · Mapping affiche statut, confiance, hint ou méthode, et preuve Bronze.

## Hors décision

`same` / `narrower` / `unresolved` sur le mapping. Validation humaine d’un claim. Activation automatique. Un chiffre dans la sortie.
