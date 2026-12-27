select
  cast(event_id as varchar) as event_id,
  cast(month as date) as month
from {{ source('bronze', 'events') }}
