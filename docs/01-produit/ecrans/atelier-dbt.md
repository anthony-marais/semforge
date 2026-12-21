# Écran — Build

`/dashboard/build`. Onglets Models, DAG, SQL, Gold. Visible pour `owner`, `admin`, `integrator`. Le `reader` voit les métriques signées et le schéma warehouse.

- Models : un clic ouvre SQL sur ce nœud (`tab` + `node`)
- DAG : streams, staging, intermediate, gold, métriques ; un clic ouvre SQL
- SQL : le premier nœud gold, ou le `node` d’URL, est sélectionné
- Gold : tables repliables, preview bornée

Santé : « Live signed » ou « Draft open », fingerprint same ou different.

L’écriture reste un brouillon tenant. Le pack publié `saas_revenue` reste verrouillé. SQL autorisé : `SELECT` / `WITH`. Rien n’est publié sans signature. L’éditeur ne produit jamais un montant.

Les anciennes URLs `/dashboard/atelier` et `/dashboard/catalog` redirigent ici.

**Preuve** : après un build de brouillon, le DAG montre staging → gold et les tests. Un SQL interdit est refusé.
