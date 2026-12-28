# Écran — Build

`/dashboard/build`. Atelier graphique du médaillon dbt, reconstruit dans Semforge sur le geste d’un poste wickd : arbre des modèles, DAG live, inspecteur, preview, tests, historique. Visible pour `owner`, `admin`, `integrator`. Le `reader` voit les métriques signées et le schéma warehouse.

- Arbre : Bronze, staging, Silver, Gold, métriques. Recherche et filtres de couche.
- DAG : nœuds par couche, statut de run, zoom, pan, sélection. Un clic ouvre l’inspecteur (`node` d’URL).
- Inspecteur : SQL compilé, lignes, amont, aval.
- Bas d’écran : preview bornée, tests, historique, brouillon SQL tenant, schéma Gold.
- **Build draft** et **Test draft** reconstruisent le brouillon. Rien n’est publié.

Santé : « Live signed » ou « Draft open », fingerprint same ou different.

L’écriture reste un brouillon tenant. Le pack publié `saas_revenue` reste verrouillé. SQL autorisé : `SELECT` / `WITH`. Rien n’est publié sans signature. L’éditeur ne produit jamais un montant.

Les anciennes URLs `/dashboard/atelier` et `/dashboard/catalog` redirigent ici.

**Preuve** : après un build de brouillon, le DAG montre staging → gold et les tests. Un SQL interdit est refusé.
