# Packs (capacité `packs`)

Un pack est un domaine métier livré prêt à l'emploi : ses entrées canoniques, ses modèles dbt, ses tests, ses métriques Ossie, ses rapports, ses questions d'évaluation et ses fixtures. Les packs sont dans l'image du plane. Le tenant n'écrit pas de pack : il le **règle** par sa définition (liaisons, paramètres, libellés).

Contenu d'un pack : [05-packs](../../05-packs/README.md). Format de `pack.yaml` : [contrat](../../06-contrats/pack-yaml.md).

## Registre (`packs/registry.py`)

Au démarrage, le registre charge chaque `packs/<pack>/<version>/` et le valide :

| Contrôle                                                                                | Échec                   |
| --------------------------------------------------------------------------------------- | ----------------------- |
| `pack.yaml` conforme à `contracts/schemas/pack.schema.json`                             | Le plane ne démarre pas |
| Chaque métrique Ossie est dans le sous-ensemble et le périmètre du moteur               | idem                    |
| Chaque rapport est conforme à `report.schema.json` et ne cite que des métriques du pack | idem                    |
| Chaque table Gold déclarée a un modèle tagué `gold` et documenté                        | idem                    |
| Chaque paramètre a un défaut parmi ses options                                          | idem                    |
| L'empreinte du dossier égale celle inscrite dans `packs/<pack>/RELEASED`                | idem                    |

La CI fait les mêmes contrôles, plus le `dbt build` des fixtures ([stratégie de tests](../../07-qualite/strategie-de-tests.md)).

## Versions

- Une version publiée ne change plus. La corriger, c'est publier la suivante dans un nouveau dossier.
- L'image garde toutes les versions publiées : une définition signée sur `1.0.0` se reconstruit à l'identique même quand `1.1.0` existe.
- Le build lit la version **de la définition**, jamais « la dernière ».
- `GET /v1/domains` signale `update_available` quand une version plus récente existe. Monter de version = `PUT …/definition` avec `pack_version`, construire le brouillon, comparer, signer.

| Saut                | Sens                                                       | Liaisons                                     |
| ------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| Correctif (`1.0.1`) | Corrige un calcul ou une description                       | Reprises telles quelles                      |
| Mineur (`1.1.0`)    | Ajoute une métrique, un paramètre, une colonne facultative | Reprises ; les ajouts prennent leur défaut   |
| Majeur (`2.0.0`)    | Change une entrée requise ou un grain                      | À revoir : la validation liste ce qui manque |

Une version retirée de l'image doit d'abord n'être plus référencée par aucune définition signée d'aucun tenant (`plane-admin check packs`).

## Activation (`packs/activation.py`)

| Action     | Route                                             | Effet                                                                                                                                                                         |
| ---------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Activer    | `PUT /v1/domains/{domain}` `{status: "active"}`   | Crée `plane.activations` ; à la première activation, crée la définition v1 en brouillon avec la dernière version du pack, les liaisons proposées et les paramètres par défaut |
| Planifier  | `PUT /v1/domains/{domain}` `{schedule}`           | Écrit `plane.schedules` et calcule `next_due_at`                                                                                                                              |
| Désactiver | `PUT /v1/domains/{domain}` `{status: "inactive"}` | Arrête la planification ; le Gold reste lisible ; les définitions restent                                                                                                     |
| Réactiver  | idem `active`                                     | Reprend là où le domaine en était                                                                                                                                             |

Supprimer un domaine et son Gold n'existe pas en v1 : c'est l'effacement du tenant qui le fait.

## État d'un domaine

Calculé à la lecture, jamais stocké :

| État             | Condition                                                                |
| ---------------- | ------------------------------------------------------------------------ |
| `needs_bindings` | Le brouillon a une entrée requise non liée ou une validation en erreur   |
| `ready_to_build` | Brouillon valide, aucun lot brouillon avec son empreinte                 |
| `building`       | Un build du domaine est `queued` ou `running`                            |
| `draft_ready`    | Lot brouillon vert avec l'empreinte du brouillon                         |
| `draft_failed`   | Le dernier build brouillon a échoué                                      |
| `signed`         | Lot en ligne construit avec la version signée, sans brouillon en attente |
| `refresh_failed` | Le dernier build en ligne a échoué ; le lot précédent reste en ligne     |

L'écran traduit ces états ([domaines](../../01-produit/ecrans/domaines.md)).

## Pages

- [Détection](detection.md) : comment le plane propose un pack et ses liaisons.
- [Activation et liaisons](activation-et-liaisons.md) : format d'une liaison, validation, méthodes.
