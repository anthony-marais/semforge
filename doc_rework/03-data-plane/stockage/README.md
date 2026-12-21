# Stockage

Trois lieux, rien d'autre : pas de SQLite, pas de catalogue de tables, pas de bus, pas d'état local en dehors des dossiers temporaires d'un run.

| Lieu                          | Contenu                                                                                 | Durée de vie                                          | Sauvegarde                                    |
| ----------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------- |
| Bucket `lake` (S3, SeaweedFS) | Bronze (Parquet + manifestes), dépôts CSV, exports Silver et rejets, artefacts de build | Longue ; rétention par type ([lac](lac.md#rétention)) | Réplication ou copie quotidienne du bucket    |
| Postgres `plane`              | Schéma `plane` (métadonnées) ; schémas Gold `g_<tenant>__<domain>`                      | Longue                                                | Dump quotidien + test de restauration mensuel |
| Dossier temporaire du run     | Fichier DuckDB, projet dbt assemblé, Parquet avant envoi                                | Le temps du run ; supprimé à la fin, même en échec    | Aucune                                        |

Conséquence : un worker peut être arrêté à tout moment. Le run reprend sur un autre worker depuis son début ; rien n'est perdu que du temps de calcul.

| Page                           | Contenu                                                                     |
| ------------------------------ | --------------------------------------------------------------------------- |
| [Base du plane](base-plane.md) | Tables du schéma `plane`, schémas Gold, rôles et droits, migrations         |
| [Lac](lac.md)                  | Clés, contrat Bronze, manifeste, porte, Silver, rétention, garde de préfixe |
