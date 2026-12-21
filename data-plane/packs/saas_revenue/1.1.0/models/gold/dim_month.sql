select
  month,
  month as month_end,
  cast(extract(year from month) as varchar) || '-Q' || cast(extract(quarter from month) as varchar) as quarter,
  cast(extract(year from month) as integer) as year
from {{ ref('fact_mrr_month') }}
group by month
