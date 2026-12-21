select
  f.account_id,
  coalesce(max(a.name), f.account_id) as name,
  max(f.plan) as plan,
  min(case when f.is_paying then f.month end) as first_paid_month
from {{ ref('fact_mrr_month') }} f
left join {{ ref('stg_account') }} a on a.account_id = f.account_id
group by f.account_id
