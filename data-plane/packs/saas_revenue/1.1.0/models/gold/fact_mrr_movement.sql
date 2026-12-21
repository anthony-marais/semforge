-- Account-month MRR movements. Signed amounts sum to the MRR variation.
with ordered as (
  select
    account_id,
    month,
    mrr_eur,
    lag(mrr_eur) over (partition by account_id order by month) as prev_mrr,
    max(case when mrr_eur > 0 then 1 else 0 end) over (
      partition by account_id
      order by month
      rows between unbounded preceding and 1 preceding
    ) as paid_before
  from {{ ref('fact_mrr_month') }}
)
select
  account_id,
  month,
  case
    when coalesce(prev_mrr, 0) = 0 and mrr_eur > 0 and coalesce(paid_before, 0) = 1 then 'reactivation'
    when coalesce(prev_mrr, 0) = 0 and mrr_eur > 0 then 'new'
    when prev_mrr > 0 and mrr_eur > prev_mrr then 'expansion'
    when prev_mrr > mrr_eur and mrr_eur > 0 then 'contraction'
    when prev_mrr > 0 and mrr_eur = 0 then 'churn'
  end as movement_type,
  case
    when coalesce(prev_mrr, 0) = 0 and mrr_eur > 0 then mrr_eur
    when prev_mrr > 0 and mrr_eur > prev_mrr then mrr_eur - prev_mrr
    when prev_mrr > mrr_eur and mrr_eur > 0 then prev_mrr - mrr_eur
    when prev_mrr > 0 and mrr_eur = 0 then prev_mrr
    else 0
  end as amount_eur,
  case
    when coalesce(prev_mrr, 0) = 0 and mrr_eur > 0 then mrr_eur
    when prev_mrr > 0 and mrr_eur > prev_mrr then mrr_eur - prev_mrr
    when prev_mrr > mrr_eur and mrr_eur > 0 then mrr_eur - prev_mrr
    when prev_mrr > 0 and mrr_eur = 0 then -prev_mrr
    else 0
  end as signed_eur
from ordered
where
  (coalesce(prev_mrr, 0) = 0 and mrr_eur > 0)
  or (prev_mrr > 0 and mrr_eur <> prev_mrr)
