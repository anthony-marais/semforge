# Médaillon dbt V2

À l’activation d’un pack, dbt construit le médaillon.

| Couche | Contenu                                 | Moteur               |
| ------ | --------------------------------------- | -------------------- |
| Bronze | Copie fidèle Parquet, ajout seul        | Extract              |
| Silver | Tables métier nettoyées, liées, testées | dbt                  |
| Gold   | Schéma étoile de lecture                | dbt puis publication |

dbt est le seul calculateur. DuckDB lit le Bronze pendant le build. Les tests bloquent avant publication. Le Gold se reconstruit en entier, écrit `__next`, puis bascule.

Le modèle canonique nomme les dimensions et faits que dbt matérialise. `canonical.yaml` pointe vers le modèle dbt déjà présent. Il ne réécrit pas le SQL. Voir [ADR V2-18](../02-architecture/decisions/adr-v2-18-modele-canonique.md).

Cible `draft` : schéma `__draft`. Cible `live` : seulement après signature, et seulement si la version signée n’a pas changé. Un refresh reconstruit. Il ne publie pas.

Le RAG n’est pas une couche du médaillon tabulaire. Il s’ajoute quand une source documentaire est activée.

## Preuve

Un domaine tenant retenu : dbt seul construit Silver et Gold. Plus de chemin Python parallèle. Signature publie. Refresh ne publie pas.
