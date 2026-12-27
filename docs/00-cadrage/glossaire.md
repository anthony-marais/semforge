# Glossaire

| Terme          | Définition                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------ |
| Organisation   | Client dans le control plane : membres, rôles, réglages                                    |
| Tenant         | Même client vu du plane. Identifiant immuable, préfixe du lac et des schémas Gold          |
| Control plane  | App SaaS TanStack : comptes, écrans, routage, notifications, audit                         |
| Data plane     | Service qui extrait, stocke, construit, signe et sert les chiffres                         |
| Connecteur     | Type de source du catalogue : `postgres`, `mysql`, `stripe`, `hubspot`, `csv`, `documents` |
| Connexion      | Source branchée par un tenant ; secret chiffré dans le plane                               |
| Stream         | Table ou objet d’API d’une connexion                                                       |
| Bronze         | Copie fidèle en Parquet, ajout seul                                                        |
| Pack           | Domaine métier livré : entrées, SQL dbt, paramètres, métriques, rapports                   |
| Domaine        | Pack activé chez un tenant (`saas_revenue`, `ops_health`, …)                               |
| Liaison        | Entrée → connexion, stream, colonnes, constantes                                           |
| Définition     | Version de pack + liaisons + paramètres + métadonnées, hachée                              |
| Brouillon      | Définition en cours, Gold `__draft`                                                        |
| Signature      | Acte d’un admin qui fige la définition et publie le lot construit avec elle                |
| Gold           | Schéma étoile Postgres lu par `query_metric` et Power BI                                   |
| `query_metric` | Seule lecture d’un chiffre : valeur, version, lot, fraîcheur, qualité                      |
| Ossie          | Format YAML des métriques                                                                  |
| Recette        | Éditeur SaaS fictif, banc de bout en bout                                                  |
| Oracle         | Résultat attendu calculé hors pipeline (`expected_mrr.json`)                               |
| Identité       | Paire app ↔ Stripe ↔ HubSpot : `same`, `narrower` ou `unresolved`                          |
| Explain        | Plan de calcul et contrôles d’un chiffre                                                   |
| Reconcile      | MRR signé vs calcul de confiance, ligne à ligne                                            |
| Atelier dbt    | Vue lecture seule du build : DAG, SQL, tests, rejets                                       |
| Placement      | Où tourne le plane : `atelier`, `heberge`, `site-client`                                   |
