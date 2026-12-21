# Sources

Routeur `sources`. Écran [sources](../../01-produit/ecrans/sources.md). Tout ce qui concerne une connexion vit dans le plane ; ce module affiche et relaie.

## Procédures

| Procédure    | Appel au plane                                      | Note                                                                    |
| ------------ | --------------------------------------------------- | ----------------------------------------------------------------------- |
| `connectors` | `GET /v1/connectors`                                | Tuiles et schémas de formulaire                                         |
| `list`       | `GET /v1/connections`                               |                                                                         |
| `get`        | `GET /v1/connections/{id}`                          | Streams, sélection, modes                                               |
| `create`     | `POST /v1/connections`                              | `Idempotency-Key` ; le secret est envoyé puis oublié                    |
| `update`     | `PATCH /v1/connections/{id}`                        | Nom, configuration, streams, colonnes sensibles, remplacement du secret |
| `remove`     | `DELETE /v1/connections/{id}`                       | `CONNECTION_IN_USE` → message qui nomme le domaine                      |
| `test`       | `POST /v1/connections/{id}/test`                    |                                                                         |
| `discover`   | `POST /v1/connections/{id}/discover`                |                                                                         |
| `preview`    | `GET /v1/connections/{id}/streams/{stream}/preview` | Affiché, jamais stocké                                                  |
| `upload`     | `POST /v1/uploads`                                  | Rend l'URL de dépôt au navigateur                                       |
| `load`       | `POST /v1/runs` `{kind: "load"}`                    | Avec `upload_id` pour un CSV                                            |
| `runs`       | `GET /v1/runs?connection_id=`                       | Historique de la connexion                                              |

Rôle minimal : `integrator`.

## Formulaire de connexion

Rendu depuis le `config_schema` (JSON Schema) du connecteur par un petit moteur maison qui sait : texte, entier, booléen, liste fermée, liste de textes. Les champs de `secret_fields` sont des champs mot de passe, jamais préremplis. Pas de bibliothèque de formulaires JSON Schema : quatre connecteurs ne la justifient pas.

## Règles

- Un secret ne passe que dans le corps de `create` ou `update`, côté serveur ; il n'est jamais dans une réponse, un journal, Sentry ou le cache client.
- Après `create`, l'écran enchaîne sur `test` puis `discover`.
- Un run actif est interrogé toutes les 3 secondes, puis plus du tout.
- Les tables de bruit ne sont pas cochées par défaut : c'est le plane qui le décide, l'écran affiche.

## Tests

- Le faux plane reçoit le secret à `create` ; aucun appel suivant, ni la base du control plane, ni les journaux capturés ne le contiennent.
- `CONNECTION_IN_USE` affiche le nom du domaine.
- Le dépôt CSV ne passe pas par le serveur : le test vérifie que la procédure ne lit aucun corps de fichier.
