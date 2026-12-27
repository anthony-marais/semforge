# Sémantique

Ossie sous-ensemble : datasets, champs ANSI_SQL, métriques, extension Semforge (`format`, `unit`, `time_dimension`, `time_aggregation`, `dimensions`).

`query_metric` est la seule lecture d’un chiffre. Valeurs en chaînes décimales. Stock (`last`) : sur trimestre/année/total, dernier mois, jamais la somme. Arrondi une fois au centime.

Métrique calculée v1 : `arr` = 12 × MRR arrondi. Vues de lecture déclarées par le pack.

Signature : `content_hash` du JSON canonique (pack_version, bindings, parameters, metrics_meta, hash Ossie). `query_metric` et `GET /v1/metrics` lisent le modèle Ossie du pack. Une métrique absente d’Ossie est refusée. Diff sémantique avant signature : règles, paramètres, métriques Ossie, chiffres brouillon vs en ligne.

Gold publié reste Postgres. Un spike SereneDB lit ce Gold en `READ_ONLY` et rejoue l’oracle ; `query_metric` ne migre pas.
