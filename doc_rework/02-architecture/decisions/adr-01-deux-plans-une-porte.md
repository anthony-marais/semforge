# ADR 01 — Deux plans, une porte

Statut : proposé. Reprend le découpage actuel (`docs/02-architecture/control-plane-et-data-plane.md`).

## Contexte

La promesse de souveraineté exige que les données du client puissent vivre ailleurs que le SaaS : dans un plane hébergé en UE aujourd'hui, chez le client demain. Le découpage en deux plans existe et fonctionne. La reconstruction pourrait le fusionner pour aller plus vite ; elle perdrait alors le placement chez le client.

## Décision

- Deux applications, deux bases Postgres, aucune jointure entre elles.
- Le control plane est la seule porte pour les personnes. L'API du plane n'est appelée que par le control plane, avec un jeton court.
- Seule exception : Power BI lit le Gold directement, avec un rôle de lecture propre au tenant.

## Conséquences

- Chaque fonction se place d'un côté ; [vue d'ensemble](../vue-d-ensemble.md) tient la liste.
- Un écran de données dépend d'un appel réseau ; la passerelle porte délais, reprises et état « injoignable ».
- Le développement local lance les deux plans (`make up`) ; le faux plane permet de travailler l'interface seule.

## Revoir quand

Jamais pour le découpage. Le transport (HTTPS direct ou canal sortant) se décide par placement.
