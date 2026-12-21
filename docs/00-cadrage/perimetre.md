# Périmètre v1 élargie

## Dans la v1

- Auth Better Auth, organisations, rôles `owner` / `admin` / `integrator` / `reader`.
- Tenant plane, JWT EdDSA de 5 minutes, passerelle unique.
- Connecteurs Postgres, Stripe, HubSpot, CSV. HubSpot apporte les sociétés CRM pour l’identité.
- Pack `saas_revenue` 1.0.0 : entrées `subscription_month` (méthodes `table` et `stripe`), `account`, `plan` ; six paramètres signés ; métriques `mrr`, `arr`, `paying_accounts`. La recette live reste signée en 1.0.0.
- Pack `saas_revenue` 1.1.0 publié : entrée `crm_company`, mouvements, NRR, GRR. Il s’ouvre en brouillon ; ces métriques n’apparaissent en lecture live qu’après signature.
- Atelier dbt en lecture dans Domains.
- Identité app ↔ Stripe ↔ HubSpot : paires `same` / `narrower` / `unresolved`, jamais de fusion silencieuse.
- Signature avec diff sémantique, publication, rollback, planification.
- Lecture citée, explain, reconcile, PDF d’impression.
- Assistant en mode règles (et modèle local s’il est là) avec dossier de preuve.
- PBIP, purge, admin plateforme, effacement, exploitation atelier et hébergé.

## Hors v1

LTV, CAC, SQL libre du lecteur, IDE dbt auteur, bannière LinkedIn dans l’app, facturation Semforge, Cube / wickd / OGDA / Lean comme dépendances, autres packs publiés, MRR signé chez un vrai client.

## Preuve

`make recette` de la base vide au MRR signé égal à l’oracle. Le lecteur voit mars 2025 à **16 536,41 €** avec citation.
