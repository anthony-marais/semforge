# Invariants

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
