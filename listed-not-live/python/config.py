"""Snapshot manifest for the study.

Inside Airbnb publishes one full scrape per city roughly every quarter. Every file
below was fetched on 2026-12-16 from data.insideairbnb.com at the URL printed here.
"""
CITIES = {
    "London":    {"path": "united-kingdom/england/london",            "snapshots": ["2025-12-13", "2026-03-21", "2026-06-19", "2026-09-17"]},
    "Barcelona": {"path": "spain/catalonia/barcelona",                "snapshots": ["2025-12-14", "2026-03-21", "2026-06-24", "2026-09-17"]},
    "Madrid":    {"path": "spain/comunidad-de-madrid/madrid",         "snapshots": ["2025-12-14", "2026-03-24", "2026-06-20", "2026-09-17"]},
    "Lisbon":    {"path": "portugal/lisbon/lisbon",                   "snapshots": ["2025-12-25", "2026-03-26", "2026-06-23", "2026-09-19"]},
    "Amsterdam": {"path": "the-netherlands/north-holland/amsterdam",  "snapshots": ["2025-12-12", "2026-03-19", "2026-06-15", "2026-09-16"]},
}
BASE = "https://data.insideairbnb.com/{path}/{date}/data/listings.csv.gz"

KEEP = [
    "id", "last_scraped", "host_id", "host_since", "host_is_superhost",
    "host_listings_count", "neighbourhood_cleansed", "latitude", "longitude",
    "property_type", "room_type", "accommodates", "bedrooms", "price",
    "minimum_nights", "has_availability", "availability_30", "availability_60",
    "availability_90", "availability_365", "number_of_reviews",
    "number_of_reviews_ltm", "number_of_reviews_l30d", "first_review",
    "last_review", "review_scores_rating", "instant_bookable", "license",
    "estimated_occupancy_l365d",
]

