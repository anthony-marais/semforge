# Gold et Ossie V2

Le Gold est le schéma étoile publié d’un domaine. Un domaine retenu compile faits, dimensions et grain de **ce** métier. Les tables d’un autre domaine n’entrent pas. Ossie est le contrat YAML lu par tout consommateur. Les métriques `count` / `sum` peuvent rester en brouillon. Une métrique métier n’entre au catalogue signé qu’avec une formule écrite, relue, puis signée.

## Contenu Ossie

Datasets, champs, métriques, dimensions, relations, `ai_context` (instructions, synonymes). Extension Semforge déjà visée en v1 : `format`, `unit`, `time_dimension`, `time_aggregation`.

`query_metric` lit ces fichiers. Plus de SQL de métrique codé seulement dans le moteur.

## Signature

`content_hash` de la définition : pack, liaisons, paramètres, métadonnées Ossie. Diff sémantique avant signature. Blast radius : métriques, vues, rapports touchés. Signer publie le brouillon vérifié. Rollback d’un cran.

Plus tard, une organisation pourra relier un provider Git. Le tag `{domain}/v{n}` reprendra le même `content_hash`. Un merge Git ne publiera pas le Gold. Voir [versioning Git](versioning-git.md).

## Vues

Le pack déclare des vues de lecture. Les outils BI lisent ces vues ou le modèle. Ils ne recalculent pas.

## Moteur

Postgres Gold aujourd’hui. SereneDB ensuite, comme lecture et RAG, après un spike qui rejoue l’oracle. Catalogue plane inchangé.
