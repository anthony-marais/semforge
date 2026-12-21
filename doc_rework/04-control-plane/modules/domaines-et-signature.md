# Domaines et signature

Routeur `domains`. Écran [domaines](../../01-produit/ecrans/domaines.md). Le module où la définition se prépare et se signe. Toute la logique (validation, empreinte, publication) est dans le plane ; le control plane présente, confirme et audite.

## Procédures

| Procédure                            | Appel au plane                                                                               | Rôle                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------- |
| `proposals`                          | `GET /v1/domains/proposals`                                                                  | integrator             |
| `list`, `get`                        | `GET /v1/domains`, `GET /v1/domains/{d}`                                                     | integrator             |
| `activate`, `deactivate`, `schedule` | `PUT /v1/domains/{d}`                                                                        | integrator             |
| `definition`                         | `GET /v1/domains/{d}/definition`                                                             | integrator             |
| `saveDefinition`                     | `PUT /v1/domains/{d}/definition`                                                             | integrator             |
| `buildDraft`                         | `POST /v1/runs` `{kind: "build", domain, target: "draft"}`                                   | integrator             |
| `refresh`                            | `POST /v1/runs` `{kind: "refresh", domain}`                                                  | integrator             |
| `compare`                            | `GET …/definition` + `POST /v1/metrics/query` avec `target: draft` et `compare_target: live` | integrator             |
| `sign`                               | `POST /v1/domains/{d}/definition/sign`                                                       | admin, sans usurpation |
| `rollback`                           | `POST /v1/domains/{d}/rollback`                                                              | admin                  |
| `lineage`                            | `GET /v1/domains/{d}/lineage`                                                                | integrator             |

## Comparer avant de signer (`compare`)

Assemblé par le control plane, sans calcul :

- les paramètres et liaisons qui diffèrent entre la version signée et le brouillon, avec le texte d'explication de chaque option (tiré de `GET /v1/packs`) ;
- pour chaque métrique du domaine, les 12 derniers mois du brouillon en regard des valeurs signées, avec l'écart calculé par le plane (`compare_target: live`) et affiché par `MetricFigure` ;
- les tests du lot brouillon et ses lignes rejetées par règle.

## Signer

1. Le bouton **Sign** est actif si l'état est `draft_ready`.
2. La fenêtre de confirmation répète la version, l'empreinte courte et les choix : « I sign definition v4 of SaaS revenue ».
3. `sign` envoie l'empreinte affichée et une `Idempotency-Key`.
4. Succès : audit (`definition.sign`, version, empreinte), notification aux membres ; l'écran passe à `signed`.
5. `DEFINITION_HASH_MISMATCH` : quelqu'un a modifié le brouillon entre-temps ; l'écran recharge et le dit.

## Règles

- Les liaisons se valident à chaque enregistrement ; l'écran affiche les problèmes rendus par le plane, colonne par colonne.
- Un paramètre modifié rend le lot brouillon obsolète : l'écran le dit et propose **Build draft**.
- Le control plane ne garde aucune copie de la définition.

## Tests

- Un `integrator` ne voit pas **Sign** ; s'il appelle `sign`, le routeur refuse avant le plane.
- Pendant une usurpation, `sign` est refusé par le routeur **et** par le plane (le faux plane vérifie `act`).
- Après `sign`, l'audit contient la version et l'empreinte ; aucune valeur de paramètre n'est copiée dans l'audit au-delà de l'empreinte.
