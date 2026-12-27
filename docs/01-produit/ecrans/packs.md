# Écran — Packs

Étape Pack de [Setup](setup.md). Catalogue des packs publiés : `saas_revenue` 1.0.0 et 1.1.0, `ops_health` 1.0.0. Badge Signed seulement si une version est vraiment signée. Badge **Proposed** si l’ontologie l’a candidat. `saas_revenue` reste le pack de preuve.

Le détail montre le flux Inputs → staging → intermediate → Gold → métriques → rapports, les colonnes, les paramètres, les marques connecteur et le SQL. 1.1.0 liste aussi les métriques de mouvement, NRR et GRR. Aucun montant n’apparaît.

**Install** sur 1.1.0 active le domaine, crée un brouillon `pack_version=1.1.0`, puis ouvre Bind. Le live signé reste 1.0.0 tant qu’on ne signe pas.

Visible pour `owner`, `admin`, `integrator`.

**Preuve** : ouvrir `saas_revenue` 1.1.0 liste `crm_company` et les métriques de mouvement ; aucun euro n’est affiché.
