# Produit actuel (photographie v1)

Cette page fige ce que Semforge est au 27 décembre 2026, avant la reconstruction V2. Analyse statique du dépôt. Recette non rejouée ce jour-là.

## Définition

Semforge est un atelier de publication de chiffres signés pour un éditeur SaaS. Un intégrateur branche Postgres, Stripe, HubSpot ou un CSV, active le pack `saas_revenue`, fige six choix de calcul, construit un Gold, puis un owner ou admin signe. Le lecteur lit un MRR cité `mrr@version`. L’assistant classe la question ; le code lit le montant déjà construit.

Stade : atelier. Un pack. Recette live signée en 1.0.0. Aucun MRR signé chez un client réel.

## Ce que le produit fait vraiment

| Capacité                 | État réel                                    |
| ------------------------ | -------------------------------------------- |
| Connecter 4 sources      | Catalogue fermé, chemin recette              |
| Proposer et lier un pack | Détection par synonymes, un pack             |
| Figer six choix MRR      | Paramètres dans la définition                |
| Construire le Gold       | Python d’abord ; dbt si les totaux matchent  |
| Signer et publier        | Hash, brouillon, bascule de schéma           |
| Lire un chiffre cité     | `query_metric`, explain, reconcile, PDF      |
| Assistant                | Règles ; le code lit le montant déjà calculé |
| Identité                 | Paires app / Stripe / HubSpot, forme recette |

## Écart entre la promesse écrite et le code

| Promesse écrite                                      | Réalité                                              |
| ---------------------------------------------------- | ---------------------------------------------------- |
| Ontologie métier des concepts, dimensions, métriques | Langage marketing. Aucun fichier d’ontologie.        |
| Ossie lu par dashboard, PDF, Power BI, assistant     | Glossaire et marketing. Métriques dans `engine.py`.  |
| dbt comme unique chemin Gold                         | Python reste la source de vérité si dbt diverge.     |
| Le planning ne publie rien                           | Le scheduler et refresh construisent `target: live`. |
| Plateforme multi-packs, hébergée, client réel        | Un pack, atelier local.                              |

## Forces à garder

Deux plans, une porte JWT. Tenant immuable. Contrat connecteur à quatre opérations. Bronze fidèle. Pack versionné. Build, draft, signature, rollback. `query_metric` et citation. Rôles integrator / reader / signer. Recette oracle.

## Faiblesses à corriger même avant la V2

Planning et refresh qui publient le live sans nouvelle signature. Isolation Gold `SET LOCAL ROLE` manquante. `run_logs` non filtrés par tenant. `plane_api` / `plane_worker` en SUPERUSER. CI limitée à lint / typecheck / oracle. Reliquats SaaS : billing, leads, chat. Ossie absent. Silver absent.

## Phrase tenable aujourd’hui

Semforge transforme des sources disparates en lectures MRR signées, avec citation, dans un atelier. « Semantics you own » décrit l’intention. L’implémentation possède un pack SQL, des paramètres signés et une lecture unique. Elle ne possède pas encore un modèle sémantique portable.
