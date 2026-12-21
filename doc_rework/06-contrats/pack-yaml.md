# `pack.yaml`

Le manifeste d'une version de pack. Validé par `contracts/schemas/pack.schema.json` au chargement du registre et dans la CI. Exemple complet : le pack [Revenus SaaS](../05-packs/revenus-saas/entrees-et-liaisons.md) ; squelette : [gabarit](../05-packs/gabarit/README.md).

## Clés de premier niveau

| Clé                    | Type                | Requise | Règle                                                                                 |
| ---------------------- | ------------------- | ------- | ------------------------------------------------------------------------------------- |
| `id`                   | string              | oui     | `^[a-z][a-z0-9_]{2,30}$` ; égal au nom du dossier du pack ; devient le nom du domaine |
| `version`              | string              | oui     | SemVer ; égal au nom du dossier de version                                            |
| `title`, `description` | `{en, fr}`          | oui     | Textes d'écran                                                                        |
| `owner_role`           | string              | oui     | Fonction métier du sponsor (`finance`, `sales`) ; informative                         |
| `grain`                | string              | oui     | Grain du fait principal, en clair                                                     |
| `inputs`               | map                 | oui     | Au moins une entrée requise                                                           |
| `parameters`           | map                 | non     | Paramètres signables                                                                  |
| `fixed_rules`          | liste de `{en, fr}` | oui     | Peut être vide ; affichée à la signature                                              |
| `gold`                 | liste               | oui     | Tables publiées ; chacune a un modèle tagué `gold`                                    |
| `metrics`              | chemin              | oui     | Un fichier Ossie                                                                      |
| `reports`              | liste de chemins    | non     | Fichiers de rapport                                                                   |
| `eval`                 | chemin              | oui     | Questions d'évaluation de l'assistant                                                 |
| `suggestions`          | liste de `{en, fr}` | non     | Questions proposées sur l'écran de l'assistant, 6 au plus                             |

## `inputs.<nom>`

| Clé           | Type       | Règle                                                                                                                                                                             |
| ------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `required`    | bool       | Une entrée requise non liée bloque la validation (`needs_bindings`)                                                                                                               |
| `description` | `{en, fr}` | —                                                                                                                                                                                 |
| `key`         | liste      | Colonnes canoniques qui forment la clé ; doublon = ligne rejetée (`duplicate_key`)                                                                                                |
| `methods`     | map        | Au moins une méthode. `table` : `{connectors, stream_hints}`. Méthode nommée d'un connecteur (`stripe`) : `{connectors, streams}`, modèles `stg_<méthode>__*` fournis par le pack |
| `columns`     | map        | Par colonne : `type` (`string`, `integer`, `decimal`, `boolean`, `date`, `timestamp`), `required`, `default` (si facultative), `synonyms` (pour la détection), `description`      |
| `constants`   | map        | Par constante : `type`, `default`, `min`, `max`, `description` ; saisies dans la liaison                                                                                          |

## `parameters.<nom>`

| Clé         | Type            | Règle                                                                                                     |
| ----------- | --------------- | --------------------------------------------------------------------------------------------------------- |
| `question`  | `{en, fr}`      | Ce que le sponsor tranche                                                                                 |
| `default`   | string ou objet | Une des options, ou un objet conforme à `schema`                                                          |
| `options`   | map             | Par option : `{en, fr}` (explication) et `needs` (colonnes `<entrée>.<colonne>` requises pour la choisir) |
| `schema`    | JSON Schema     | Pour un paramètre objet (ex. `currency_conversion`) ; exclusif de `options`                               |
| `vs_stripe` | `{en, fr}`      | Facultatif ; écart attendu avec le tableau de bord Stripe, pour l'assistant                               |

Les modèles lisent un paramètre par la macro `param('<nom>')` ; un paramètre déclaré et jamais lu, ou lu et jamais déclaré, fait échouer la CI.

## Contrôles du registre

En plus du schéma : chaque `needs` désigne une colonne déclarée ; chaque défaut est une option ; chaque table de `gold` a un modèle ; les métriques et les rapports passent leurs propres contrôles ; l'empreinte du dossier égale celle de `RELEASED` pour une version publiée ([packs](../03-data-plane/packs/README.md#registre-packsregistrypy)).

## Ce qui a disparu

- `blocking_tests` : la sévérité est déclarée sur chaque test dbt.
- `sources`, `suggested_streams`, `mapping_id` : remplacés par `inputs` et leurs `methods`.
- `domain`, `freshness`, `owner` : `id` donne le domaine, la cadence est dans la planification du tenant.
