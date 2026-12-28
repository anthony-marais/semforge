# Format de pack

Un pack publié vit sous `data-plane/packs/{id}/{version}/`.

```
pack.yaml
ontology.yaml
models/staging/*.sql
models/intermediate/*.sql
models/gold/*.sql
metrics/{id}.ossie.yaml
```

## pack.yaml

- `id`, `version`, `title`, `description`
- `inputs` : streams attendus, synonymes de colonnes, méthodes `table` ou `stripe`
- `parameters` : les six choix de calcul
- `metrics`, `reports`
- `ontology.yaml` : concepts, relations, règles, concepts de métrique, contrat de données. Indépendant des sources.
- Ossie : Semantic Layer signé. Il ne se déduit pas tout seul de l’ontologie.

Les packs livrés `saas_revenue` 1.0.0 et 1.1.0, ainsi que `ops_health` 1.0.0, ne sont pas éditables. La recette live reste la référence 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature.

## Copie tenant

`PUT /v1/domains/{d}/pack-draft` enregistre une copie de travail : `pack.yaml` + SQL.

Règles SQL :

- `SELECT` ou `WITH` seulement
- pas de DDL, DML, ni lecture d’un autre tenant
- `POST .../pack-draft/validate` refuse le reste

Enregistrer change le hash du brouillon. Un build est obligatoire. La signature publie. `make recette` continue d’utiliser le pack livré.

## Lecture

- `GET /v1/packs`
- `GET /v1/packs/{id}?version=`
- `GET /v1/packs/{id}/models/{path}?version=`

La fiche n’affiche aucun montant.

## Proposition

`POST /v1/packs/propose` prend une description en langage naturel et propose le pack, les liaisons et le SQL. Mode règles. Aucun chiffre n’est calculé. L’humain valide, build, teste, signe.
