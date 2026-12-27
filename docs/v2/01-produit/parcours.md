# Parcours V2

1. Créer l’organisation, ouvrir le tenant.
2. Sources : catalogue des 12 connecteurs livrés. Install ouvre Test, Discover, Load. Secrets dans le plane.
3. Ontologie : le moteur lit les schémas et le Bronze, propose termes, clés, liaisons, packs. L’écran montre le graphe et l’inspecteur. Aucune question métier pendant cette construction. **Activate** ouvre le catalogue packs.
4. Pack : catalogue installable. **Install** active le domaine et ouvre le brouillon. Le live signé ne bouge pas.
5. Bind : lier les streams (`connexion · stream`), poser les paramètres du pack.
6. Médaillon : dbt construit Bronze → Silver → Gold. RAG seulement si une source documentaire est activée.
7. Atelier : DAG, run de brouillon, impact, dérive, tests, preview. Le pack publié reste verrouillé.
8. Check : comparer brouillon et live, relire identités, ouvrir le diff sémantique et le blast radius. Sans brouillon : Build draft.
9. Sign : owner ou admin fige la définition et publie le lot. L’intégrateur demande la signature.
10. Usages : dashboard, rapports, BI, assistant. Chaque montant cite version, fraîcheur, qualité.

Le lecteur voit les lectures signées, les rapports et l’assistant. Il ne voit ni Sources, ni ontologie en brouillon, ni atelier, ni SQL.

## Preuve

Après activation et build, le Gold brouillon porte un Ossie. Après signature, le LLM et le dashboard lisent la même métrique citée. Un document RAG ne produit aucun montant. L’oracle `saas_revenue` reste mars 2025 = 16 536,41 €, citation `mrr@1`.
