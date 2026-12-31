# ADR V2-20 — Packs hors produit

**Accepté.** Les packs livrés `saas_revenue` et `ops_health` sortent du produit. Aucun domaine figé n’est une porte d’entrée. Le contrat vivant est le modèle tenant, compilé après rétention d’un domaine découvert.

## Place

Sources → Discover → Domain Discovery → humain retient → modèle tenant → Bronze → dbt → Gold → signature → lecture.

`GET /v1/packs` n’est plus la porte. Discovery ne propose plus de packs connus comme activation. `build_gold` refuse un domaine sans modèle tenant.

## Hors décision

Jeu de démo client. Oracle SaaS comme juge produit. Pack métier livré plus tard sans nouvel ADR.
