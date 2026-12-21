select
  cast(id as varchar) as plan_id,
  cast(name as varchar) as name
from {{ source('bronze', 'plan') }}
