-- Start rate for each candidate signal, among waiting new listings that were still listed
-- at the next scrape. March and June cohorts together. The March-only table used
-- to choose the rule is 09_rule_selection.sql.
create or replace view factor_table as
with base as (select * from mart_cohorts where waiting and not left_platform),
signals as (
    select city, seen_on, started, 'no open nights in 90' as signal,
           case when no_open_nights then 'yes' else 'no' end as value from base
    union all select city, seen_on, started, 'instant bookable',
           case when instant_bookable then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'superhost',
           case when is_superhost then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'host runs 5+ listings',
           case when host_listing_count >= 5 then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'minimum stay 28+ nights',
           case when coalesce(minimum_nights,0) >= 28 then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'price over 1.5x area median',
           case when coalesce(price_vs_area,0) > 1.5 then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'price under 0.7x area median',
           case when price_vs_area is not null and price_vs_area < 0.7 then 'yes' else 'no' end from base
    union all select city, seen_on, started, 'private room not entire home',
           case when room_type = 'Private room' then 'yes' else 'no' end from base
)
select signal, value, count(*) as listings,
       round(100.0*count(*) filter (where started)/count(*),1) as start_rate_pct
from signals group by 1,2 order by 1,2;

