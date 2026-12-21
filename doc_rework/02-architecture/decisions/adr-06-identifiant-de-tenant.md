# ADR 06 — Un identifiant de tenant immuable

Statut : proposé.

## Contexte

Le préfixe du lac et les schémas Gold dérivent aujourd'hui du slug de l'organisation (`planeLakeOrgId(slug)`). La détection et la liste des packs utilisent un autre identifiant, celui d'une organisation catalogue (`catalogOrgId()`). Un slug peut changer ; deux identifiants pour un même client compliquent chaque requête et chaque test d'isolation.

## Décision

- À la création de l'organisation, le control plane génère `tenantId` : `t` suivi de 11 caractères `[a-z0-9]` (ex. `t4k9m2x7q1ab`). Il ne change plus.
- Il nomme le préfixe du lac (`<tenant>/…`), les schémas Gold (`g_<tenant>__<domain>`) et les rôles de lecture (`g_<tenant>_live`, `g_<tenant>_draft`, `g_<tenant>_bi`).
- Le jeton le porte dans la revendication `tenant`. C'est la seule source du tenant côté plane.
- Le catalogue (packs, signatures de détection) n'appartient à aucun tenant : il n'a pas besoin d'identifiant.

## Conséquences

- Renommer le slug ne touche aucune donnée.
- Les noms Postgres restent courts : `g_` + 12 + `__` + domaine (≤ 24) + `__draft` reste sous la limite de 63 octets.
- Le format est vérifié par une expression régulière à l'entrée du plane ; un tenant invalide donne `401`.

## Revoir quand

Jamais.
