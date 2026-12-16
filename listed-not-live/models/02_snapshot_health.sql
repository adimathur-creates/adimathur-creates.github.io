-- A scrape that returned far fewer rows than the city's usual size cannot prove a listing
-- was absent, so it is marked incomplete and no listing is counted as new from it.
create or replace view snapshot_health as
with counts as (
    select city, snapshot_date, count(*) as listings
    from stg_listings group by 1,2
), med as (
    select city, median(listings) as typical from counts group by 1
)
select c.city, c.snapshot_date, c.listings, m.typical,
       (c.listings >= 0.85 * m.typical) as is_complete,
       row_number() over (partition by c.city order by c.snapshot_date) as snap_no,
       lead(c.snapshot_date) over (partition by c.city order by c.snapshot_date) as next_snapshot
from counts c join med m using (city);

