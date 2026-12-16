create or replace view mart_factor_lift as
with base as (
    select * from mart_cohorts
    where waiting and not left_platform
), flagged as (
    select city, seen_on, started,
           case when no_open_nights            then 'no open nights in the next 90'
                when coalesce(price_vs_area,0) > 1.5 then 'priced over 1.5x the area median'
                when coalesce(minimum_nights,0) >= 28 then 'minimum stay of 28 nights or more'
                else 'none of the three' end as factor
    from base
)
select factor, count(*) as listings,
       round(100.0 * count(*) filter (where started) / count(*), 1) as start_rate_pct
from flagged group by 1 order by start_rate_pct;

