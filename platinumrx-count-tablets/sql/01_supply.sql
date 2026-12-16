-- When does each patient's supply of each medicine run out?
-- order_items(patient_id, order_date, medicine, strips, tablets_per_strip, tablets_per_day)
-- Dates are day numbers so this runs in SQLite. Swap in your warehouse's date functions.
CREATE VIEW supply AS
WITH fills AS (            -- two lines for one medicine on one day are one fill
  SELECT patient_id, medicine, order_date,
         SUM(1.0 * strips * tablets_per_strip / tablets_per_day) AS days
  FROM order_items
  GROUP BY patient_id, medicine, order_date
),
running AS (
  SELECT *, SUM(days) OVER (PARTITION BY patient_id, medicine ORDER BY order_date) AS days_so_far
  FROM fills
)
SELECT patient_id, medicine, order_date, days,
       -- Order early: new tablets start after the old ones finish, so leftovers carry over.
       -- Order late: the clock restarts on the new order date.
       -- MAX keeps whichever start is later.
       days_so_far + MAX(order_date - (days_so_far - days)) OVER (
         PARTITION BY patient_id, medicine ORDER BY order_date
       ) AS runs_out
FROM running;
