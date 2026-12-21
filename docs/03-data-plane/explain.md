# Explain et reconcile

`POST /v1/metrics/explain` : plan de calcul, contrôles (période, nuls, jointure, dimensions), exclusions (`status_reason`), paramètres signés.

`POST /v1/metrics/reconcile` : MRR signé vs calcul de confiance ligne à ligne sur `fact_mrr_month`. L’écart total égale la somme des écarts de lignes.

Les deux passent par le Gold et citent la définition. Ils ne recalculent pas le MRR dans le SaaS.
