# Rapports (Reports)

Lire les chiffres signés, les filtrer, les exporter. Le lecteur ne fabrique pas de mesure : il lit ce que le pack livre.

## Pour qui

Tous les membres. Un `reader` ne voit que les rapports des domaines signés et seulement le Gold en ligne.

## Liste

Un rapport par ligne : titre, domaine, version de la définition, heure du dernier lot. En v1, un seul : `signed_mrr`. En v1.1 s'ajoute `board_monthly`.

## Vue d'un rapport

- **En-tête** : titre, phrase de lecture du pack (« Each figure is the latest month, not the sum of the months »), version signée, fraîcheur.
- **Filtres** : plage de mois (12 derniers par défaut), dimensions déclarées par le rapport (en v1 : plan, devise d'origine).
- **Visuels** : `kpi`, `bar`, `line`, `table`. Chacun affiche sa citation (`MetricFigure`).
- **Qualité** :
  - `ok` : rien de plus ;
  - `warning` : pastille et liste des tests en avertissement au survol ;
  - `stale` : le dernier rafraîchissement a échoué ; les chiffres restent ceux du dernier lot en ligne, avec un bandeau.
- **Actions** :
  - Export PDF : le rapport tel qu'affiché, avec les filtres, la citation de chaque visuel et la fraîcheur en pied de page ;
  - Ask about this report : ouvre l'Assistant avec le rapport en contexte ;
  - Power BI (owner, admin, integrator) : télécharge le PBIP du domaine.

## Règles

- Une plage de mois sur une métrique de stock (MRR, ARR, clients payants) affiche la valeur du **dernier mois** de la plage en KPI et la série mois par mois en graphique. La règle vient de la métrique, pas du visuel ([query_metric](../../03-data-plane/semantique/query-metric.md)).
- Tous les visuels d'un rapport se chargent en un appel (`POST /v1/reports/{id}/data`).
- Le PDF limite un tableau à 500 lignes ; au-delà, il l'indique.

## Critères d'acceptation

- Sur la recette, le KPI MRR de mars 2025 égale l'oracle au centime.
- Changer la plage ne fait qu'un appel au plane.
- Le PDF contient, pour chaque visuel, `métrique@version` et l'heure du lot.
- Un `reader` qui force `target=draft` dans une requête reçoit `403`.

## Plus tard

Exploration au clic, filtre croisé entre visuels, ouverture d'un autre rapport filtré (vague B de `docs/01-produit/fonctions-ecran-lecteur.md`).
