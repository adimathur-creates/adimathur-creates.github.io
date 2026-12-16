-- New listings, their state the first time we see them, and what happened by the next scrape.
create or replace view mart_cohorts as
with firsts as (
    select * from int_first_seen
    where is_first_sighting and is_complete and next_snapshot is not null and snap_no >= 2
      -- a listing with reviews older than the previous scrape is not new, it just reappeared
      and (first_review is null or first_review > snapshot_date - interval 200 day)
), med as (
    select city, snapshot_date, neighbourhood, room_type,
           median(price) as median_price_same_area_type
    from firsts
    where price is not null
    group by 1,2,3,4
)
select f.city,
       f.snapshot_date                                              as seen_on,
       f.next_snapshot                                              as next_on,
       date_diff('day', f.snapshot_date, f.next_snapshot)           as window_days,
       f.listing_id, f.room_type, f.neighbourhood, f.price,
       m.median_price_same_area_type,
       case when f.price is not null and m.median_price_same_area_type > 0
            then f.price / m.median_price_same_area_type end       as price_vs_area,
       f.availability_90,
       (coalesce(f.availability_90, 0) = 0)                        as no_open_nights,
       coalesce(f.reviews, 0)                                       as reviews_at_first_sight,
       (coalesce(f.reviews, 0) = 0)                                 as waiting,
       f.instant_bookable, f.is_superhost, f.minimum_nights,
       coalesce(f.host_listing_count, 1)                            as host_listing_count,
       n.listing_id is null                                         as left_platform,
       case when n.listing_id is null then null
            when coalesce(n.reviews,0) > 0 then true else false end as started
from firsts f
left join med m using (city, snapshot_date, neighbourhood, room_type)
left join stg_listings n
       on n.city = f.city and n.listing_id = f.listing_id and n.snapshot_date = f.next_snapshot;

