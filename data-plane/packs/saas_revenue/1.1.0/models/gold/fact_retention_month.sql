-- Monthly retention from signed MRR and movements.
with months as (
  select
    month,
    sum(mrr_eur) as ending_mrr,
    count(distinct case when mrr_eur > 0 then account_id end) as paying_accounts
  from {{ ref('fact_mrr_month') }}
  group by month
),
moved as (
  select
    month,
    sum(case when movement_type = 'new' then amount_eur else 0 end) as mrr_new,
    sum(case when movement_type = 'reactivation' then amount_eur else 0 end) as mrr_reactivation,
    sum(case when movement_type = 'expansion' then amount_eur else 0 end) as mrr_expansion,
    sum(case when movement_type = 'contraction' then amount_eur else 0 end) as mrr_contraction,
    sum(case when movement_type = 'churn' then amount_eur else 0 end) as mrr_churn,
    count(distinct case when movement_type = 'churn' then account_id end) as churned_logos
  from {{ ref('fact_mrr_movement') }}
  group by month
)
select
  m.month,
  lag(m.ending_mrr) over (order by m.month) as starting_mrr,
  m.ending_mrr,
  coalesce(v.mrr_new, 0) as mrr_new,
  coalesce(v.mrr_reactivation, 0) as mrr_reactivation,
  coalesce(v.mrr_expansion, 0) as mrr_expansion,
  coalesce(v.mrr_contraction, 0) as mrr_contraction,
  coalesce(v.mrr_churn, 0) as mrr_churn,
  case
    when lag(m.paying_accounts) over (order by m.month) > 0
      then coalesce(v.churned_logos, 0)::numeric / lag(m.paying_accounts) over (order by m.month)
    else 0
  end as logo_churn_rate,
  case
    when lag(m.ending_mrr) over (order by m.month) > 0
      then (
        lag(m.ending_mrr) over (order by m.month)
        + coalesce(v.mrr_expansion, 0)
        + coalesce(v.mrr_reactivation, 0)
        - coalesce(v.mrr_contraction, 0)
        - coalesce(v.mrr_churn, 0)
      ) / lag(m.ending_mrr) over (order by m.month)
    else 0
  end as nrr,
  case
    when lag(m.ending_mrr) over (order by m.month) > 0
      then (
        lag(m.ending_mrr) over (order by m.month)
        - coalesce(v.mrr_contraction, 0)
        - coalesce(v.mrr_churn, 0)
      ) / lag(m.ending_mrr) over (order by m.month)
    else 0
  end as grr
from months m
left join moved v on v.month = m.month
