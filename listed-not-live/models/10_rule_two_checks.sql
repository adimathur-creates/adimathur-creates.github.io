-- The two-check rule, scored on each cohort separately. Checks: no open nights in 90, or a
-- minimum stay of 28 nights or more. Chosen on March (see 09_rule_selection.sql).
create or replace view rule_two_checks as
select city, seen_on,
       case when seen_on < '2026-06-01' then 'selection (March)' else 'test (June)' end as cohort_role,
       count(*) as waiting_listings,
       count(*) filter (where no_open_nights or coalesce(minimum_nights,0) >= 28) as flagged,
       round(100.0 * count(*) filter (where no_open_nights or coalesce(minimum_nights,0) >= 28) / count(*), 1) as flagged_pct,
       count(*) filter (where not started) as failures,
       count(*) filter (where (no_open_nights or coalesce(minimum_nights,0) >= 28) and not started) as caught,
       round(100.0 * count(*) filter (where (no_open_nights or coalesce(minimum_nights,0) >= 28) and not started)
             / nullif(count(*) filter (where no_open_nights or coalesce(minimum_nights,0) >= 28), 0), 1) as fail_rate_flagged,
       round(100.0 * count(*) filter (where not (no_open_nights or coalesce(minimum_nights,0) >= 28) and not started)
             / nullif(count(*) filter (where not (no_open_nights or coalesce(minimum_nights,0) >= 28)), 0), 1) as fail_rate_unflagged,
       round(100.0 * count(*) filter (where (no_open_nights or coalesce(minimum_nights,0) >= 28) and not started)
             / nullif(count(*) filter (where not started), 0), 1) as recall_pct
from mart_cohorts
where waiting and not left_platform
group by 1,2,3
order by seen_on, city;

