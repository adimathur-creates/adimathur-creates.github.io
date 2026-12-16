# Listed is not live

**What happens to a marketplace's new supply in its first 90 days, and whether the listings that will fail can be spotted early.**

18,754 new listings across London, Barcelona, Madrid, Lisbon and Amsterdam, followed through two quarterly cohorts of public Inside Airbnb data.

## The answer, first

- **57.8% of new listings had no review at all the first time we saw them.** Of those still listed at the next scrape, 51.5% got a first review inside ~90 days.
- **28.2% of new listings were gone from the city's next scrape.** Listing counts overstate live supply by roughly a quarter.
- **A listing with no open night almost never sells.** New listings with zero open nights in the next 90 days got a first review 8.6% of the time, against 54.4% for the rest (486 listings, a 46-point gap).
- **A long minimum stay does the same thing.** 28 nights or more: 23.1% start rate, against 56.1%.
- **A two-check rule is precise and incomplete.** Built on the March cohort, tested on June: it flagged 19.4% of June's waiting listings, and 80.6% of those never got a first review, against 43.5% of the ones it left alone. It caught 30.9% of all failures. About seven in ten failures are not flagged, and the public fields here do not separate them, which is the case for an internal listing-state field and a randomised nudge, not for a cleverer guess from outside.

Dashboard: `index.html` (static, no dependencies). Open it in a browser.

## Why this question

Marketplaces that make publishing supply cheap move the bottleneck from *adding* a listing to *a listing's first booking*. Headout's own 2026 Holiday Release does exactly that: Magic Listing imports an operator's whole catalogue and puts most listings live in under two minutes. When that is true, the useful question is not how much supply exists, but how much of it can sell, and how early the ones that cannot can be seen.

Airbnb hosts are not tours. What transfers is the shape of the problem and the method: new supply, a first customer, a short observation window, and public signals only.

## Method

| Step | What it does |
|---|---|
| `python/download.py` | Fetches the 20 public scrapes listed in `python/config.py` into `raw/`. Polite, one file at a time. |
| `python/ingest.py` | Loads every scrape into DuckDB as `raw_listings`, one row per listing per scrape. |
| `models/01_stg_listings.sql` | Typed, trimmed view. |
| `models/02_snapshot_health.sql` | Flags incomplete scrapes. A file with under 85% of the city's usual row count cannot prove a listing was absent, so no listing is counted as new from it. It can still prove a listing already existed. |
| `models/03_int_first_seen.sql` | First appearance of each listing in any scrape, complete or not. |
| `models/04_mart_cohorts.sql` | One row per new listing: its state at first sighting, its outcome at the next scrape. |
| `models/05_mart_cohort_summary.sql` | Start rate, churn and "no open nights" by city and cohort. |
| `models/06_mart_factor_lift.sql` | Start rate by factor group. |
| `models/07_mart_rule.sql` | An earlier three-check version that also used price, kept for comparison. The published rule is the two-check rule in `models/10_rule_two_checks.sql`. |
| `models/08_factor_table.sql` | Every candidate signal on the same footing. |
| `models/09_rule_selection.sql` | Chooses the two checks using the March cohort only: the two signals with the largest negative gap in start rate. |
| `models/10_rule_two_checks.sql` | Scores the two-check rule on each cohort separately. |
| `python/build_dashboard.py` | Renders `index.html` from the marts. |

Definitions:

- **New listing**: present in a scrape, absent from every earlier scrape (short ones included), first seen in a complete scrape, and either no first review or one dated less than 200 days before that scrape.
- **Waiting**: zero reviews at first sighting.
- **Started**: reviews above zero at the next scrape.
- **Window**: the gap between the two scrapes, 85 to 95 days depending on city.
- **Left**: absent from the next scrape. Reported separately; never scored as a failure.

Two cohorts, kept apart on purpose: the **March 2026** cohort (Barcelona, Madrid, Lisbon) chooses the rule; the **June 2026** cohort (all five cities) tests it once. The choice rule is mechanical and written down: among the seven candidate signals, take the two with the largest negative gap in start rate on March alone. On March the gaps ran from 57.6 points (no open nights) and 34.2 (minimum stay 28+) down to 17.6 for private rooms and 5.5 for price, so the two checks follow from the March data, not from the June result.

## Run it

```bash
pip install duckdb pandas
python3 python/download.py
python3 python/ingest.py
python3 run.py            # runs every model, prints the marts
python3 python/build_dashboard.py
```

## What this cannot tell you

- A review is not a booking. Listings that sell without reviews look like failures, so every start rate here is a floor.
- Listings that leave have no outcome. 28.2% leave; they are counted, not scored.
- Homes are not tours. The method transfers, the market does not.
- This is a link, not a cause. The honest next step is an experiment: nudge half the operators whose listing is flagged, compare first bookings in 30 days.

## Data and licence

Inside Airbnb public scrapes, CC BY 4.0, fetched 16 December 2026. raw/ and the DuckDB file are git-ignored and not committed, because the publisher asks that its data not be reposted. This repository holds code and aggregate results only. Inside Airbnb is not affiliated with this work, and neither is Headout.

## One limit worth naming: London and Amsterdam

The March file for London holds about 58% of the city's usual rows, and Amsterdam's about 62%. Those files can prove a listing existed but not that it did not, so they are used only to rule listings out. The cost: a listing added before March but missing from the short file still counts as new in June. London is about 61% of the June cohort, so some of its 9,376 "new" listings may be older than they look. For that reason, read "new" here as "first appeared in the data".

Re-running the June test on the three cities whose files are complete (Barcelona, Lisbon, Madrid) keeps the rule's shape: 2,244 waiting listings, 35.0% flagged, 76.2% of flagged listings never get a first review against 39.6% of the rest, and 50.9% of all failures caught. On those three cities it flags a larger share than across all five (35.0% against 19.4%), slightly less of what it flags goes on to fail (76.2% against 80.6%), and it catches far more of the failures (50.9% against 30.9%).

