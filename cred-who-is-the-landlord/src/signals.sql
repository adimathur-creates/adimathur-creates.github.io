-- Landlord-level signals, computed from each landlord's first 30 days of incoming rent.
-- This is the decision point: after 30 days a landlord is either trusted, or its payouts are held for review.
-- {data} is replaced with the folder and world prefix, e.g. data/v1_

CREATE OR REPLACE TABLE p AS SELECT * FROM read_csv_auto('{data}payments.csv');
CREATE OR REPLACE TABLE l AS SELECT * FROM read_csv_auto('{data}landlords.csv');
CREATE OR REPLACE TABLE t AS SELECT * FROM read_csv_auto('{data}tenants.csv');
CREATE OR REPLACE TABLE c AS SELECT * FROM read_csv_auto('{data}cards.csv');

-- typical rent per city, from all payments (fraud is a small share, so the median holds)
CREATE OR REPLACE TABLE city_rent AS
SELECT t.city, median(p.amount) AS med_rent FROM p JOIN t USING (tenant_id) GROUP BY 1;

CREATE OR REPLACE TABLE first_pay AS SELECT landlord_id, min(day) AS d0 FROM p GROUP BY 1;

-- the window every signal is allowed to see: first 30 days of payments to that landlord
CREATE OR REPLACE TABLE w AS
SELECT p.*, f.d0, t.city AS tenant_city, t.device_id AS tenant_device, t.ip_block AS tenant_ip,
       c.added_day, c.holder_name_match
FROM p JOIN first_pay f USING (landlord_id) JOIN t USING (tenant_id) JOIN c USING (card_id)
WHERE p.day < f.d0 + 30;

CREATE OR REPLACE TABLE per_tenant AS
SELECT landlord_id, tenant_id, count(*) AS n FROM w GROUP BY 1, 2;

-- how many landlords were onboarded from the same phone, or the same network, within 30 days of each other
CREATE OR REPLACE TABLE dev_peers AS
SELECT a.landlord_id, count(DISTINCT b.landlord_id) AS landlords_same_device
FROM l a JOIN l b ON a.onboard_device = b.onboard_device AND a.landlord_id <> b.landlord_id
              AND abs(a.onboard_day - b.onboard_day) <= 30
GROUP BY 1;
CREATE OR REPLACE TABLE ip_peers AS
SELECT a.landlord_id, count(DISTINCT b.landlord_id) AS landlords_same_ip
FROM l a JOIN l b ON a.onboard_ip = b.onboard_ip AND a.landlord_id <> b.landlord_id
              AND abs(a.onboard_day - b.onboard_day) <= 30
GROUP BY 1;
-- agreements built from the same document template, onboarded within 30 days (public templates are huge, broker ones are not)
CREATE OR REPLACE TABLE tmpl AS
SELECT a.landlord_id, count(DISTINCT b.landlord_id) AS same_template_30d,
       count(DISTINCT b.landlord_id) FILTER (WHERE a.payout_branch = b.payout_branch) AS same_template_same_branch_30d
FROM l a JOIN l b ON a.agreement_template = b.agreement_template AND a.landlord_id <> b.landlord_id
              AND abs(a.onboard_day - b.onboard_day) <= 30
GROUP BY 1;

CREATE OR REPLACE TABLE features AS
SELECT
  l.landlord_id, l.kind, l.city,
  count(*)                                              AS n_payments,
  count(DISTINCT w.tenant_id)                           AS n_tenants,
  count(DISTINCT w.tenant_city)                         AS n_tenant_cities,
  avg((w.tenant_city <> l.city)::INT)                   AS share_other_city,
  sum(w.amount)                                         AS amount_30d,
  max(w.amount)                                         AS max_amount,
  median(w.amount) / max(cr.med_rent)                   AS rent_vs_city,
  avg((w.amount % 1000 = 0)::INT)                       AS share_round,
  (SELECT max(n) FROM per_tenant pt WHERE pt.landlord_id = l.landlord_id) AS max_pay_per_tenant,
  max((w.tenant_device = l.onboard_device)::INT)        AS tenant_device_is_landlord_device,
  max((w.tenant_ip = l.onboard_ip)::INT)                AS tenant_ip_is_landlord_ip,
  min(w.d0) - max(l.onboard_day)                        AS days_onboard_to_first_pay,
  avg((w.day - w.added_day <= 1)::INT)                  AS share_new_card,
  avg((NOT w.holder_name_match)::INT)                   AS share_holder_mismatch,
  count(DISTINCT w.card_id)::DOUBLE / count(DISTINCT w.tenant_id) AS cards_per_tenant,
  coalesce(max(dp.landlords_same_device), 0)            AS landlords_same_device,
  coalesce(max(ip.landlords_same_ip), 0)                AS landlords_same_ip,
  coalesce(max(tm.same_template_30d), 0)                AS same_template_30d,
  coalesce(max(tm.same_template_same_branch_30d), 0)    AS same_template_same_branch_30d,
  max(w.d0)                                             AS d0
FROM l JOIN w USING (landlord_id)
JOIN city_rent cr ON cr.city = l.city
LEFT JOIN dev_peers dp USING (landlord_id)
LEFT JOIN ip_peers ip USING (landlord_id)
LEFT JOIN tmpl tm USING (landlord_id)
GROUP BY l.landlord_id, l.kind, l.city;

-- money each landlord received after the 30-day decision point: what a payout hold would have stopped
CREATE OR REPLACE TABLE after_window AS
SELECT p.landlord_id, sum(p.amount) AS amount_after, sum(p.amount) FILTER (WHERE p.label <> 'honest') AS fraud_after
FROM p JOIN first_pay f USING (landlord_id) WHERE p.day >= f.d0 + 30 GROUP BY 1;
