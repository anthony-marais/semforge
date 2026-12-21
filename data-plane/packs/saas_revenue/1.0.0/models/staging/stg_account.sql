select
  cast(id as varchar) as account_id,
  cast(name as varchar) as name,
  cast(plan_id as varchar) as plan_id
from {{ source('bronze', 'account') }}
