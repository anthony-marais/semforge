-- Same six signed parameters as the Python engine.
with rated as (
  select
    account_id,
    month,
    currency,
    plan_id,
    case
      when not is_active then 'inactive'
      when is_trial and '{{ var("trial", "exclude_until_paid") }}' = 'exclude_until_paid' then 'trial'
      when is_paused and '{{ var("paused", "exclude") }}' = 'exclude' then 'paused'
      when is_unpaid and '{{ var("unpaid", "include_until_cancel") }}' = 'exclude_from_first_failure' then 'unpaid'
      else 'counted'
    end as status_reason,
    (
      cast(seats as decimal(20, 8)) * cast(unit_price_cents as decimal(20, 8))
      * case
          when billing_interval = 'year' and '{{ var("annual_normalization", "divide_by_12") }}' = 'divide_by_12'
            then cast({{ var("annual_billed_months", 12) }} as decimal(20, 8)) / 12
          when billing_interval = 'year' and '{{ var("annual_normalization", "divide_by_12") }}' = 'full_in_billing_month'
            then case when extract(month from month) = billing_anchor_month then cast({{ var("annual_billed_months", 12) }} as decimal(20, 8)) else 0 end
          else 1
        end
      * case
          when '{{ var("discount", "deduct_while_active") }}' = 'deduct_while_active'
            then 1 - cast(discount_rate as decimal(20, 8))
          else 1
        end
      * case
          when currency = 'eur' then 1
          else cast({{ var("usd_rate", "0.92") }} as decimal(20, 8))
        end
      / 100
    ) as list_mrr_eur
  from {{ ref('stg_subscription_month') }}
)
select
  account_id,
  month,
  currency,
  plan_id,
  status_reason,
  list_mrr_eur,
  case when status_reason = 'counted' then list_mrr_eur else 0 end as mrr_eur
from rated
