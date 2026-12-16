-- When each listing first appears in any scrape, and whether this row is that first sighting.
create or replace view int_first_seen as
with s as (
    select l.*, h.is_complete, h.snap_no, h.next_snapshot
    from stg_listings l join snapshot_health h using (city, snapshot_date)
), seen as (
    -- presence in ANY file, including a short one, proves a listing already existed
    select city, listing_id, min(snapshot_date) as first_seen_on from stg_listings group by 1,2
)
select s.*, f.first_seen_on,
       (s.snapshot_date = f.first_seen_on) as is_first_sighting
from s join seen f using (city, listing_id);

