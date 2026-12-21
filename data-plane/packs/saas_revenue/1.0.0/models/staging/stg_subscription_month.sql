-- Canonical subscription month from bronze. Source column names follow the recette extracts.
select
  cast(account_id as varchar) as account_id,
  cast(month as date) as month,
  cast(active as boolean) as is_active,
  cast(seats as integer) as seats,
  cast(seat_cents as integer) as unit_price_cents,
  cast(interval as varchar) as billing_interval,
  lower(cast(currency as varchar)) as currency,
  cast(coalesce(cast(discount as varchar), '0') as decimal(20, 8)) as discount_rate,
  cast(coalesce(cast(in_trial as varchar), 'false') as boolean) as is_trial,
  cast(coalesce(cast(paused as varchar), 'false') as boolean) as is_paused,
  cast(false as boolean) as is_unpaid,
  cast(coalesce(cast(billing_month as varchar), '0') as integer) as billing_anchor_month,
  cast(plan_id as varchar) as plan_id
from {{ source('bronze', 'subscription_month') }}
