# Glossaire

Le vocabulaire de la nouvelle app. Le nom entre parenthèses est celui du code et de l'API.

## Organisation et accès

| Terme                              | Définition                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Organisation (`Organization`)      | Le client dans le control plane : membres, rôles, réglages                                                                          |
| Tenant (`tenant`)                  | Le même client vu du data plane. Identifiant court, immuable, créé avec l'organisation. Il préfixe le lac et nomme les schémas Gold |
| Control plane                      | L'app SaaS : comptes, écrans, routage, notifications, audit                                                                         |
| Data plane (plane)                 | Le service qui extrait, stocke, construit, signe et sert les chiffres                                                               |
| Placement (`DATA_PLANE_PLACEMENT`) | Où tourne le plane : `atelier`, `heberge`, `site-client`                                                                            |
| Site (`DATA_PLANE_SITE`)           | Étiquette libre du lieu : `local`, `eu`, `fr`, `client-lan`                                                                         |
| Rôle membre                        | `owner`, `admin`, `integrator`, `reader` dans le control plane                                                                      |
| Rôle plane                         | `admin`, `editor`, `reader`, porté par le jeton                                                                                     |
| Admin plateforme                   | Opérateur Semforge (`user.role = admin`) : utilisateurs, organisations, planes                                                      |

## Sources et chargement

| Terme                    | Définition                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Connecteur (`connector`) | Un type de source du catalogue fermé : `postgres`, `stripe`, `csv`, puis `hubspot`                                                        |
| Connexion (`connection`) | Une source branchée par un tenant : configuration et secret chiffré, stockés dans le plane                                                |
| Stream (`stream`)        | Une table ou un objet d'API d'une connexion (`public.subscription_month`, `invoice`)                                                      |
| Découverte (`discover`)  | Liste des streams et de leurs colonnes, lue sur la source                                                                                 |
| Chargement (run `load`)  | Copie des streams choisis d'une connexion vers le Bronze                                                                                  |
| Extraction (`extract`)   | Le résultat d'un chargement pour un stream : fichiers Parquet + manifeste, identifiés par `extract_id`                                    |
| Bronze                   | La copie fidèle de la source, en Parquet, en ajout seul                                                                                   |
| Porte (`gate`)           | Les contrôles qui acceptent ou refusent une extraction avant qu'un build la lise                                                          |
| Colonne sensible         | Colonne personnelle d'un stream (désignée par le connecteur, par un motif de nom ou par l'utilisateur) ; elle est hachée à l'atterrissage |

## Packs et construction

| Terme                        | Définition                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| Pack (`pack`)                | Un domaine métier livré : entrées, modèles dbt, paramètres, métriques, rapports, questions d'évaluation |
| Domaine (`domain`)           | Un pack activé chez un tenant (`saas_revenue`)                                                          |
| Entrée canonique (`input`)   | Une table que le pack attend, avec ses colonnes (`subscription_month`)                                  |
| Liaison (`binding`)          | Le lien entre une entrée et un stream : connexion, stream, correspondance de colonnes, constantes       |
| Proposition (`proposal`)     | Un pack que la détection suggère, avec le score de chaque entrée                                        |
| Construction (run `build`)   | dbt sur DuckDB, tests, export Silver, publication Gold                                                  |
| Cible (`target`)             | `draft` (brouillon, visible des intégrateurs et admins) ou `live` (en ligne, visible de tous)           |
| Silver                       | Tables nettoyées d'un build, exportées en Parquet pour l'audit, avec leurs rejets                       |
| Gold                         | Le schéma étoile publié dans Postgres, lu par `query_metric` et Power BI                                |
| Lot Gold (`gold_batch`)      | Une publication du Gold : quand, depuis quelles extractions, avec quelle définition                     |
| Rafraîchissement (`refresh`) | Des chargements puis un build en ligne, enchaînés                                                       |

## Définition et lecture

| Terme                                 | Définition                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Paramètre de définition (`parameter`) | Un choix qui fait diverger les MRR (annuel, remise, essai…), déclaré par le pack, fixé par le tenant |
| Définition (`definition`)             | Version du pack + paramètres + métadonnées des métriques, hachée (`content_hash`)                    |
| Brouillon (`draft`)                   | La définition en cours d'édition                                                                     |
| Signature (`sign`)                    | L'acte d'un `admin` qui fige la définition et publie le lot construit avec elle                      |
| Métrique (`metric`)                   | Une mesure déclarée en Ossie, lue par `query_metric`                                                 |
| Ossie                                 | Le format YAML des métriques (datasets, champs, métriques, contexte IA)                              |
| Moteur maison (`house engine`)        | Le compilateur Ossie → SQL Postgres, au périmètre écrit                                              |
| `query_metric`                        | La seule lecture d'un chiffre : valeur, version, lot, fraîcheur, qualité                             |
| Lecture stock                         | Une métrique de fin de période (MRR) : sur une plage, on lit la dernière période, on ne somme pas    |
| Fraîcheur                             | L'heure du lot Gold et des extractions qu'il a lues                                                  |
| Qualité                               | `ok`, `warning` ou `stale`, avec les tests qui l'expliquent                                          |
| Rapport (`report`)                    | Une définition JSON de visuels, livrée par le pack                                                   |
| PBIP                                  | Le projet Power BI compilé depuis le Gold et les métriques signées                                   |
| Recette                               | L'éditeur SaaS fictif qui sert de banc d'essai de bout en bout                                       |
| Oracle                                | Le résultat attendu calculé hors pipeline (`expected_mrr.json`)                                      |
