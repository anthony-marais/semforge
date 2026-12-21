# ADR 04 — Gold reconstruit en entier ; signer, c'est publier

Statut : proposé.

## Contexte

Le plane actuel maintient un Silver incrémental (`_state.json`), fusionne le Gold par clé, saute un build dont l'empreinte n'a pas changé, et garde des tables `__prev` une à une. Le wedge traite quelques milliers à quelques centaines de milliers de lignes : un build complet prend des secondes. Par ailleurs, signer et publier sont deux actes séparés, ce qui laisse un écart possible entre ce qui a été relu et ce qui est en ligne.

## Décision

- Chaque build reconstruit tout le domaine depuis les extractions qu'il épingle au départ.
- Il publie dans un schéma temporaire `g_<tenant>__<domain>__next`, puis bascule par renommage de schémas, dans une transaction :
  - cible `draft` : `__next` remplace `__draft` ;
  - cible `live` : le schéma en ligne devient `__prev`, `__next` devient le schéma en ligne.
- Avant toute signature, les builds vont en `draft`. **Signer promeut le brouillon** : le schéma en ligne devient `__prev`, `__draft` devient le schéma en ligne. Aucun recalcul entre relecture et publication.
- Après la signature, les rafraîchissements planifiés reconstruisent `live` avec la définition signée.
- Une bascule `live` vérifie que la version signée n'a pas changé depuis le début du build ; sinon le lot est abandonné (`DEFINITION_CHANGED`).
- Le retour arrière échange le schéma en ligne et `__prev`, et remet la version de définition du lot restauré.

## Conséquences

- Plus d'état incrémental à réparer, plus d'empreinte de build.
- Un seul `__prev` par domaine : un retour arrière d'un cran.
- Le coût d'un build croît avec le volume ; il est mesuré à chaque run (`compute_ms`).

## Revoir quand

Un build dépasse 10 minutes ou un domaine dépasse ~50 millions de lignes Gold : introduire l'incrémental pour les faits en ajout seul.
