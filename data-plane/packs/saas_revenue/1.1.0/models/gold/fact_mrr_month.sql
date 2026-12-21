select
  r.account_id,
  r.month,
  coalesce(p.name, 'unknown') as plan,
  r.currency,
  r.status_reason,
  r.list_mrr_eur,
  r.mrr_eur,
  r.mrr_eur > 0 as is_paying
from {{ ref('int_mrr_rated') }} r
left join {{ ref('stg_account') }} a on a.account_id = r.account_id
left join {{ ref('stg_plan') }} p on p.plan_id = coalesce(r.plan_id, a.plan_id)
