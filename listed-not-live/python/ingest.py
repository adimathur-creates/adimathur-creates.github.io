"""Load every snapshot into a DuckDB table `raw_listings` (one row per listing per snapshot)."""
import gzip, os, re
import duckdb, pandas as pd
from config import CITIES, KEEP

SCHEMA = """
CREATE TABLE raw_listings (
  id VARCHAR, city VARCHAR, snapshot_date DATE, last_scraped VARCHAR, host_id VARCHAR,
  host_since VARCHAR, host_is_superhost VARCHAR, host_listings_count VARCHAR,
  neighbourhood_cleansed VARCHAR, latitude DOUBLE, longitude DOUBLE, property_type VARCHAR,
  room_type VARCHAR, accommodates VARCHAR, bedrooms VARCHAR, price_num DOUBLE,
  minimum_nights VARCHAR, has_availability VARCHAR, availability_30 VARCHAR,
  availability_60 VARCHAR, availability_90 VARCHAR, availability_365 VARCHAR,
  number_of_reviews VARCHAR, number_of_reviews_ltm VARCHAR, number_of_reviews_l30d VARCHAR,
  first_review VARCHAR, last_review VARCHAR, review_scores_rating VARCHAR,
  instant_bookable VARCHAR, license VARCHAR, estimated_occupancy_l365d VARCHAR)
"""

def parse_price(v):
    if not isinstance(v, str) or not v.strip():
        return None
    s = re.sub(r"[^0-9.,]", "", v).replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None

def main(db="data.duckdb"):
    con = duckdb.connect(db)
    first = True
    con.execute("DROP TABLE IF EXISTS raw_listings")
    for city, meta in CITIES.items():
        for snap in meta["snapshots"]:
            fn = f"raw/{city.lower()}_{snap}.csv.gz"
            if not os.path.exists(fn):
                print("missing", fn); continue
            df = pd.read_csv(fn, usecols=KEEP, dtype=str, compression="gzip")
            df["city"] = city
            df["snapshot_date"] = snap
            df["price_num"] = df["price"].map(parse_price)
            df = df.drop(columns=["price"])
            # keep the columns the models need
            df = df[["id", "city", "snapshot_date", "last_scraped", "host_id", "host_since",
                     "host_is_superhost", "host_listings_count", "neighbourhood_cleansed",
                     "latitude", "longitude", "property_type", "room_type", "accommodates",
                     "bedrooms", "price_num", "minimum_nights", "has_availability",
                     "availability_30", "availability_60", "availability_90", "availability_365",
                     "number_of_reviews", "number_of_reviews_ltm", "number_of_reviews_l30d",
                     "first_review", "last_review", "review_scores_rating", "instant_bookable",
                     "license", "estimated_occupancy_l365d"]]
            con.register("tmp_df", df)
            if first:
                con.execute(SCHEMA)
                first = False
            con.execute("INSERT INTO raw_listings BY NAME SELECT * FROM tmp_df")
            print(city, snap, len(df))
    print(con.execute("SELECT city, snapshot_date, count(*) FROM raw_listings GROUP BY 1,2 ORDER BY 1,2").fetchall())

if __name__ == "__main__":
    main()

