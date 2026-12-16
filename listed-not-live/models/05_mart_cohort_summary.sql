create or replace view mart_cohort_summary as
select city, seen_on, window_days,
       count(*)                                                        as new_listings,
       count(*) filter (where waiting)                                 as waiting_for_first_review,
       count(*) filter (where waiting and not left_platform)                    as waiting_observable,
       count(*) filter (where waiting and started)                     as started_within_window,
       round(100.0 * count(*) filter (where waiting and started)
             / nullif(count(*) filter (where waiting and not left_platform), 0), 1) as start_rate_pct,
       count(*) filter (where left_platform)                                    as left_before_next_scrape,
       count(*) filter (where no_open_nights)                          as no_open_nights,
       round(100.0 * count(*) filter (where no_open_nights) / count(*), 1) as no_open_nights_pct
from mart_cohorts group by 1,2,3 order by 2,1;

