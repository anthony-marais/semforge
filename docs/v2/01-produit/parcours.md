# Parcours V2

1. Créer l’organisation, ouvrir le tenant.
2. Sources : catalogue des 12 connecteurs livrés. Install ouvre Test, Discover. Secrets dans le plane. Discover catalogue streams, colonnes, clés primaires et clés étrangères.
3. Ontologie : après Discover, Domain Discovery découpe des domaines métier. Un LLM local peut nommer en brouillon. L’humain scinde, fusionne, renomme, puis **Retenir ce domaine** compile le modèle tenant.
4. Domaine : le candidat retenu devient le domaine actif. Le live signé ne bouge pas.
5. Bind : lier les streams (`connexion · stream`), puis charger Bronze.
6. Médaillon : dbt construit Bronze → staging → Gold. RAG seulement si une source documentaire est activée.
7. Atelier : DAG, run de brouillon, impact, dérive, tests, preview. Le modèle publié reste verrouillé.
8. Check : comparer brouillon et live, relire identités, ouvrir le diff sémantique. La liste nomme les objets touchés. Elle ne publie pas. Sans brouillon : Build draft.
9. Sign : owner ou admin fige la définition et publie le lot. L’intégrateur demande la signature.
10. Usages : dashboard, explorateur, rapports, BI, assistant. Chaque lecture cite version, lignée et, pour un montant, `MetricFigure`.

Plus tard, avant ou après Bind, l’owner pourra relier le dépôt Git de l’organisation. Ce geste ne change pas les étapes 8 et 9 : Check compare, Sign publie.

Le lecteur voit les lectures signées, les rapports et l’assistant. Il ne voit ni Sources, ni ontologie en brouillon, ni atelier, ni SQL.

## Preuve

Après rétention et build, le Gold brouillon porte un Ossie tenant. Après signature, le LLM et le dashboard lisent la même métrique citée. Un document RAG ne produit aucun montant. Un domaine hors pack se retient, se construit, et `query_metric` renvoie un comptage cité.
