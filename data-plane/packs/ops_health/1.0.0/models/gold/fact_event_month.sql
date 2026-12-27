select
  month,
  count(*) as event_count
from {{ ref('stg_events') }}
group by month
