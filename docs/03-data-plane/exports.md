# Exports

- Rapports : JSON des packs signés, données via `query_metric`. Un tenant `ops_health` voit `signed_events`, pas le MRR.
- PDF : page d’impression de l’app et export serveur (`/api/reports/pdf`).
- PBIP : archive compilée depuis l’Ossie signé du domaine, connexion Gold, mesures DAX traduites, aucun montant ni secret. `GET /v1/exports/pbip?domain=`.
- Identifiants BI : rôle `g_<tenant>_bi`, membre du live seulement, mot de passe montré une fois. Un renouvellement coupe l’ancien. Le brouillon est refusé.
