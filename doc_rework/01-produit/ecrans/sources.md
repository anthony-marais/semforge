# Sources

Brancher une source, choisir ce qu'on en copie, la charger, voir ce qui est arrivé. Un seul écran remplace Sources, Ingestion, Connectors et Destinations.

## Pour qui

owner, admin, integrator.

## Liste

Une ligne par connexion : nom, connecteur, état du dernier test, dernier chargement (statut, heure, lignes), streams choisis. Bouton **Connect**.

## Connect

1. Choisir un connecteur parmi quatre tuiles au plus : Postgres, Stripe, CSV, puis HubSpot en v1.1. Pas de catalogue de 99 tuiles.
2. Remplir le formulaire. Les champs viennent du schéma de configuration du connecteur (`GET /v1/connectors`) ; les champs secrets sont des champs mot de passe, jamais réaffichés.
3. **Test** : réponse en moins de 10 secondes, avec un code d'erreur et une action si ça échoue (« SOURCE_AUTH_FAILED — check the user and password »).
4. **Save** : la connexion est créée dans le plane ; l'écran passe à l'onglet Streams.

CSV : déposer un fichier ; il devient un stream de la connexion CSV du tenant.

## Détail d'une connexion

| Onglet   | Contenu                                                                                                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Streams  | Les streams découverts, avec colonnes et types. Case à cocher par stream, mode `full` ou `append` quand le connecteur le permet. Les streams qu'un pack proposé utilise sont marqués. Bouton **Rediscover** |
| Runs     | L'historique des chargements de cette connexion : statut, durée, lignes, code d'erreur. Lien vers le détail dans Monitor                                                                                    |
| Preview  | Les 50 premières lignes de la dernière extraction d'un stream ; les colonnes sensibles apparaissent hachées                                                                                                 |
| Settings | Renommer, remplacer le secret, supprimer                                                                                                                                                                    |

Bouton **Load now** : lance un chargement des streams choisis.

## Règles

- Supprimer une connexion liée à un domaine actif est refusé ; l'écran nomme le domaine.
- Remplacer le secret relance un test ; l'ancien secret reste actif tant que le nouveau n'a pas passé le test.
- L'aperçu lit le Bronze, jamais la source en direct.

## Critères d'acceptation

- Sur la recette, la connexion Postgres découvre les schémas `public`, `stripe`, `hubspot`, `cfo` ; les tables de bruit (`orders_backup_2024`, `tmp_import_deals`, `stg_stripe__invoices`) ne sont pas cochées par défaut.
- Le mot de passe saisi n'apparaît ni dans la base du control plane, ni dans ses journaux, ni dans une réponse d'API.
- Un chargement relancé deux fois produit deux extractions distinctes, sans doublon dans le Silver.
