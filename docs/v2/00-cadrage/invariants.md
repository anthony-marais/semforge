# Invariants V2

Les dix invariants v1 restent. La V2 en ajoute, et en précise d’autres. Recadrage du 30 décembre 2026 : packs hors produit, lecture publiée au-delà des seules métriques, lignée de bout en bout.

## Conservés

1. Deux plans, deux bases Postgres, une porte : la passerelle du control plane.
2. Le SaaS ne stocke ni ligne client ni secret de source.
3. Un chiffre sort de `query_metric` sur le Gold. Aucun autre chemin.
4. L’IA ne produit jamais un chiffre. Elle classe une intention ; le code compose la réponse.
5. Les règles métier vivent dans le SQL du modèle tenant et les paramètres signés.
6. Le Gold se reconstruit en entier, puis bascule de schéma. Signer = publier le brouillon vérifié.
7. Un identifiant de tenant immuable (`t` + 11 caractères `[a-z0-9]`).
8. Le plane filtre toujours par le tenant du jeton. Le SaaS filtre toujours par l’organisation.
9. Aucun écran n’affiche un montant sans `MetricFigure` et citation.
10. L’éclat visuel signe un mot, la barre signature, ou le point de surtitre. Jamais un bouton ni un fond.

## Ajoutés

11. Après connexion des sources, le moteur propose une ontologie depuis le catalogue. L’humain retient. La signature publie.
12. Un chiffre destiné à un LLM ou à un rapport sort du modèle signé, lu sur le Gold.
13. Le RAG répond sur des documents. Il ne remplace pas une lecture du Gold.
14. Un connecteur entre dans le catalogue seulement s’il tient le contrat à quatre opérations.
15. Après `discover`, Domain Discovery propose des domaines métier candidats depuis le catalogue source, y compris PK et FK. Un humain retouche puis retient. Le plane compile le modèle tenant. Le Bronze se charge après ce choix, avant de construire. Une clé hub partagée ne fusionne pas les domaines.
16. Le LLM assistant ne voit que le modèle signé : datasets, entités, métriques, dimensions. Jamais le Bronze brut comme source de réponse. Le LLM Discovery, s’il est local, voit seulement le catalogue Discover. Jamais les lignes. Jamais un montant.
17. Un refresh ou un planning reconstruit. Il ne publie pas le live sans nouvelle signature.
18. dbt est le seul calculateur du médaillon. Plus de chemin Python parallèle.
19. Le contrat vivant est le modèle tenant. Aucun pack disque n’est une porte d’activation.
20. On s’inspire des projets externes. On n’embarque pas leur code sans ADR d’intégration.
21. Ontologie, modèle dimensionnel et Semantic Layer restent trois modèles distincts. L’ontologie n’engendre pas Ossie toute seule.
22. Chaque domaine retenu porte sa propre ontologie. Un glossaire d’entreprise ne fusionne pas les domaines.
23. Quand une organisation relie un provider Git, Git mémorise les définitions. Un merge, un push ou une revue Git ne publie pas le live. Seule la signature publie.
24. Une question d’entité ou de records lit le Gold signé via `lookup_entity` ou `query_records`. Le code compose. La réponse cite.
25. Toute réponse publiée porte une lignée : source, stream, clé, modèle, colonne, version.

## Précisions

L’invariant 4 autorise un LLM après signature, outillé sur le modèle publié. Il interdit le text-to-SQL qui exécute et renvoie le résultat, le chemin Answer de NVIDIA, l’agent OGDA `ask`, l’Analyst Helix comme porte d’un montant, et un assistant d’atelier qui répond un montant depuis les lignes.

L’invariant 16 sépare deux LLM. L’assistant reste borné au modèle signé. Discovery peut nommer des domaines depuis le catalogue, en brouillon, sur un runtime local. Voir [ADR V2-24](../02-architecture/decisions/adr-v2-24-domain-discovery-metier.md).

L’invariant 3 reste la porte unique d’un montant, que le moteur d’exécution du Gold soit Postgres ou, plus tard, un moteur de lecture évalué.

L’invariant 23 s’applique au chantier ultérieur de versioning Git. Le SaaS ne stocke ni token Git ni fichiers de définition. Les secrets Git restent dans le plane.

L’invariant 19 retire `saas_revenue` et `ops_health` du produit. Un fixture de non-régression temporaire n’est pas une porte client.
