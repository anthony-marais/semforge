# Promesse V2

Semforge est une plateforme data agnostique. Une entreprise, une startup ou une autre organisation arrive, quels que soient ses sources et son métier. Elle connecte ses logiciels, ses bases, ses fichiers et ses documents. Le moteur propose une ontologie depuis ces sources. Un humain retient. Semforge construit un médaillon, publie un modèle, et répond à toute question dont la réponse est dans ce modèle publié, avec lignée et citation.

## Parcours

1. L’organisation ouvre un tenant isolé.
2. Elle branche le plus de sources possible.
3. Juste après Discover, le moteur propose des domaines, des types, des propriétés, des liens et des mappings.
4. Un humain retient un domaine. Le plane compile le modèle tenant. Bronze se charge ensuite.
5. dbt construit le médaillon : Bronze, Silver, Gold.
6. Le Gold porte datasets, dimensions, faits et métriques relues.
7. Un responsable signe. Rien n’est publié sans signature.
8. L’assistant, l’explorateur, le reporting et les LLM lisent le modèle publié. Le code lit. La réponse cite la version et la lignée.

## Trois lectures, un Gold

- Une question d’entité lit une fiche, ses propriétés et ses liens.
- Une question de records lit un filtre, une dimension, un top, une période.
- Une question d’agrégat lit une métrique signée via `query_metric`.

Le reporting n’a pas besoin du LLM. Le LLM n’invente pas la réponse. Le RAG répond sur des documents. Il ne remplace pas une lecture du Gold.

## Preuve de la promesse

Un lecteur suit ce dossier sans ouvrir le chat. Un tenant sans pack disque connecte une source, retient un domaine, publie, et obtient une réponse citée. Chaque montant sort de `query_metric` sur le Gold signé. Chaque fiche cite sa lignée jusqu’à la source.
