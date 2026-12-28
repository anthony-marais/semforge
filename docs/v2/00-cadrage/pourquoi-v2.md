# Pourquoi une V2

Le dépôt actuel est une tranche verticale réussie : un éditeur SaaS, quatre connecteurs, un pack MRR, une lecture signée. L’objectif V2 décrit une autre catégorie de produit.

## Ce qui change de catégorie

| Axe             | Aujourd’hui (v1)                       | V2                                            |
| --------------- | -------------------------------------- | --------------------------------------------- |
| Client          | Éditeur SaaS                           | Entreprise, startup, tout domaine             |
| Sources         | Quatre connecteurs fermés              | Catalogue le plus large possible              |
| Connaissance    | Pack SQL et synonymes                  | Ontologie de domaine, puis mapping            |
| Après connexion | Détection `saas_revenue` par synonymes | Mapping des concepts vers les sources         |
| Pack            | Un pack écrit à la main                | Domaines proposés puis activés                |
| Construction    | Gold MRR ; Python puis dbt candidat    | Médaillon dbt jusqu’au modèle sémantique      |
| Sémantique      | Métriques codées ; Ossie nommé         | Ossie signé en Gold                           |
| LLM             | Règles, `query_metric`                 | LLM branché sur Ossie signé                   |
| RAG             | Absent                                 | Seulement pour les sources non tabulaires     |
| Reporting       | Dashboard, PDF, PBIP stub              | Modèles de pack lus par les outils BI         |
| Atelier dbt     | Lecture DAG / SQL / Gold               | Atelier vivant : run, impact, dérive, preview |

## Ce qui ne change pas de nature

La fin de chaîne actuelle reste le contrat de consommation : Gold, signature, métrique citée, reporting qui ne recalcule pas. `saas_revenue` devient le premier pack de preuve de la plateforme. Il cesse d’être la définition du produit.

## Phrase

Le projet actuel n’est pas à jeter. C’est le dernier kilomètre d’un seul domaine. La V2 ajoute tout le premier kilomètre : connecteurs, ontologie, proposition, médaillon générique, Ossie.
