-- One row per listing per snapshot, typed and trimmed.
create or replace view stg_listings as
select
    city,
    cast(snapshot_date as date)                                as snapshot_date,
    id                                                          as listing_id,
    nullif(trim(host_id), '')                                   as host_id,
    case when lower(coalesce(host_is_superhost,'')) = 't' then true else false end as is_superhost,
    try_cast(nullif(trim(host_listings_count), '') as integer)  as host_listing_count,
    nullif(trim(neighbourhood_cleansed), '')                    as neighbourhood,
    try_cast(nullif(trim(room_type), '') as varchar)            as room_type,
    try_cast(nullif(trim(property_type), '') as varchar)        as property_type,
    try_cast(nullif(trim(accommodates), '') as integer)         as accommodates,
    price_num                                                   as price,
    try_cast(nullif(trim(minimum_nights), '') as integer)       as minimum_nights,
    try_cast(nullif(trim(availability_90), '') as integer)      as availability_90,
    try_cast(nullif(trim(availability_30), '') as integer)      as availability_30,
    try_cast(nullif(trim(number_of_reviews), '') as integer)    as reviews,
    try_cast(nullif(trim(number_of_reviews_ltm), '') as integer) as reviews_ltm,
    try_cast(nullif(trim(review_scores_rating), '') as double)  as rating,
    try_cast(nullif(trim(first_review), '') as date)            as first_review,
    case when lower(coalesce(instant_bookable,'')) = 't' then true else false end as instant_bookable,
    case when nullif(trim(license), '') is not null then true else false end as has_license
from raw_listings;

