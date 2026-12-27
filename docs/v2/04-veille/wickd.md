# wickd

Source : [github.com/EricLamphere/wickd](https://github.com/EricLamphere/wickd). MIT. ~15 étoiles au 27 décembre 2026. UI locale dbt-core : Mac Apple Silicon, ou navigateur via `task start`.

## Ce qu’il fait

DAG live, run/build/test, logs, SQL Monaco, impact, dérive, preview, historique, lineage colonne, contrats, slim builds, MetricFlow, dashboards métriques. Assistant local Wicky en Pro. FastAPI + React, SSE, SQLite. Un processus dbt par invocation.

## Décision V2

Oui, une couche de ce type. Non comme dépendance. Semforge reconstruit l’atelier dans Build, multi-tenant, borné par le pack et la signature.

## À reprendre

DAG avec statut. Impact. Dérive. Preview. Historique. Lineage colonne. Diffs proposés, jamais écrits seuls.

## À laisser

Outil mono-utilisateur. Terminal. Git local. MetricFlow comme Gold. Wicky qui interroge l’entrepôt et répond un montant. Dépendance à 15 étoiles, Pro payant.
