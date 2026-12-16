-- A three-check warning rule, scored on the cohort it was not built on.
create or replace view mart_rule as
select city, seen_on,
       count(*)                                                        as waiting_listings,
       count(*) filter (where no_open_nights
                           or coalesce(price_vs_area,0) > 1.5
                           or coalesce(minimum_nights,0) >= 28)        as flagged,
       round(100.0 * count(*) filter (where no_open_nights
                           or coalesce(price_vs_area,0) > 1.5
                           or coalesce(minimum_nights,0) >= 28) / count(*), 1) as flagged_pct,
       round(100.0 * count(*) filter (where started) / count(*), 1)    as base_failure_pct,
       count(*) filter (where started and (no_open_nights
                           or coalesce(price_vs_area,0) > 1.5
                           or coalesce(minimum_nights,0) >= 28))       as misses,
       count(*) filter (where not started and (no_open_nights
                           or coalesce(price_vs_area,0) > 1.5
                           or coalesce(minimum_nights,0) >= 28))       as caught,
       count(*) filter (where not started)                             as failures,
       count(*) filter (where not started and not (no_open_nights
                           or coalesce(price_vs_area,0) > 1.5
                           or coalesce(minimum_nights,0) >= 28))       as missed
from mart_cohorts
where waiting and not left_platform
group by 1,2 order by 2,1;

