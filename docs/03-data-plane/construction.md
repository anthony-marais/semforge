# Construction et publication

Chaque build assemble un projet dbt jetable : socle `data-plane/dbt/` + modèles du pack. DuckDB lit le Bronze. Staging et intermediate forment le Silver de build. Tests bloquants. Gold copié dans `__next`, puis bascule transactionnelle. dbt est le seul calculateur : un échec dbt rend le build rouge. `gold_engine` vaut `dbt`.

Cible `draft` : schéma `__draft`. Cible `live` : seulement après signature, et seulement si la version signée n’a pas changé.

Signer : empreinte, lot draft vert, bascule draft → live, ancienne live → prev. Rollback : échange live et prev, un cran.
