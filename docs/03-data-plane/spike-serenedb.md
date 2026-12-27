# Spike SereneDB

Option A : Postgres Gold inchangé. `query_metric` lit ce Gold.

Option B, spike seulement : SereneDB attache le plane en `READ_ONLY`, lit `fact_mrr_month`, rejoue mars 2025. Citation toujours celle de `query_metric`.

Pas de migration du Gold, pas de cluster, pas de zero-ETL sur les sources client.

```bash
make spike-serenedb
```
