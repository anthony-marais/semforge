# Invariants V2

Les dix invariants v1 restent. La V2 en ajoute, et en précise d’autres.

## Conservés

1. Deux plans, deux bases Postgres, une porte : la passerelle du control plane.
2. Le SaaS ne stocke ni ligne client ni secret de source.
3. Un chiffre sort de `query_metric` sur le Gold. Aucun autre chemin.
4. L’IA ne produit jamais un chiffre. Elle classe une intention ; le code compose la réponse.
5. Les règles métier vivent dans le SQL du pack et les paramètres signés.
6. Le Gold se reconstruit en entier, puis bascule de schéma. Signer = publier le brouillon vérifié.
7. Un identifiant de tenant immuable (`t` + 11 caractères `[a-z0-9]`).
8. Le plane filtre toujours par le tenant du jeton. Le SaaS filtre toujours par l’organisation.
9. Aucun écran n’affiche un montant sans `MetricFigure` et citation.
10. L’éclat visuel signe un mot, la barre signature, ou le point de surtitre. Jamais un bouton ni un fond.

## Ajoutés

11. L’ontologie propose. L’humain active. La signature publie.
12. Un chiffre destiné à un LLM ou à un rapport sort du modèle Ossie signé, lu sur le Gold.
13. Le RAG répond sur des documents. Il ne remplace pas une métrique.
14. Un connecteur entre dans le catalogue seulement s’il tient le contrat à quatre opérations.
15. La construction d’ontologie décrit les sources avant toute question métier.
16. Le LLM ne voit que le modèle signé : datasets, métriques, dimensions. Jamais le Bronze brut comme source de chiffre.
17. Un refresh ou un planning reconstruit. Il ne publie pas le live sans nouvelle signature.
18. dbt est le seul calculateur du médaillon. Plus de chemin Python parallèle.
19. `saas_revenue` reste le pack de preuve. Il n’est plus le plafond du produit.
20. On s’inspire des projets externes. On n’embarque pas leur code sans ADR d’intégration.

## Précisions

L’invariant 4 autorise un LLM après signature, outillé sur Ossie. Il interdit le text-to-SQL qui exécute et renvoie le résultat, le chemin Answer de NVIDIA, l’agent OGDA `ask`, et un assistant d’atelier qui répond un montant depuis les lignes.

L’invariant 3 reste la porte unique, que le moteur d’exécution du Gold soit Postgres ou, plus tard, un moteur de lecture évalué.
