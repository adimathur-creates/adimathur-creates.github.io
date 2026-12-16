-- The two checks are chosen on the March cohort alone: take the two candidate signals with the
-- largest negative gap in start rate. June is never used to choose them.
create or replace view rule_selection as
with base as (
    select * from mart_cohorts
    where waiting and not left_platform and seen_on < '2026-06-01'
), sig as (
    select started, 'no open nights in 90' as signal, case when no_open_nights then 'yes' else 'no' end as value from base
    union all select started, 'minimum stay 28+', case when coalesce(minimum_nights,0) >= 28 then 'yes' else 'no' end from base
    union all select started, 'private room', case when room_type = 'Private room' then 'yes' else 'no' end from base
    union all select started, 'price over 1.5x area median', case when coalesce(price_vs_area,0) > 1.5 then 'yes' else 'no' end from base
    union all select started, 'price under 0.7x area median', case when price_vs_area is not null and price_vs_area < 0.7 then 'yes' else 'no' end from base
    union all select started, 'host runs 5+ listings', case when host_listing_count >= 5 then 'yes' else 'no' end from base
    union all select started, 'superhost', case when is_superhost then 'yes' else 'no' end from base
)
select signal,
       count(*) filter (where value = 'yes') as listings_with_signal,
       round(100.0 * count(*) filter (where value = 'yes' and started)
             / nullif(count(*) filter (where value = 'yes'), 0), 1) as start_rate_with,
       round(100.0 * count(*) filter (where value = 'no' and started)
             / nullif(count(*) filter (where value = 'no'), 0), 1) as start_rate_without,
       round(
         100.0 * count(*) filter (where value = 'yes' and started) / nullif(count(*) filter (where value = 'yes'), 0)
       - 100.0 * count(*) filter (where value = 'no' and started) / nullif(count(*) filter (where value = 'no'), 0), 1) as gap_points
from sig
group by 1
order by gap_points;

