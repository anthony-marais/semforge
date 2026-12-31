# Modèle tenant

Le contrat vivant n’est plus un pack disque. Il se compile à la rétention d’un domaine découvert.

```
ontologie tenant
modèle canonique : dimensions, faits
models/staging/*.sql
models/silver/*.sql
models/gold/*.sql
Ossie tenant
```

## Contrat

- `id`, `version`, domaine
- streams liés après rétention
- mappings stream/colonne → concept/propriété
- règles de contrat : grain, identifiant, cardinalité
- Ossie : Semantic Layer signé. Il ne se déduit pas tout seul de l’ontologie.

Aucun pack livré n’est une porte d’entrée. `GET /v1/packs` n’active rien. La recette découvre, retient, construit, signe, puis lit une réponse citée.

## Copie tenant

`PUT /v1/domains/{d}/pack-draft` enregistre une copie de travail du SQL tenant.

Règles SQL :

- `SELECT` / `WITH` seulement
- dbt reste le seul calculateur
- rien n’est publié sans signature
