-- One row per patient on day :today.
-- Remind on the FIRST medicine to run out. Call someone lapsed only when ALL have run out,
-- because a doctor may have stopped one of them.
WITH latest AS (
  SELECT patient_id, medicine, MAX(runs_out) AS runs_out, MAX(order_date) AS last_order
  FROM supply WHERE order_date <= :today
  GROUP BY patient_id, medicine
),
patient AS (
  SELECT patient_id, MIN(runs_out) AS first_out, MAX(runs_out) AS last_out, MAX(last_order) AS last_order
  FROM latest GROUP BY patient_id
)
SELECT patient_id, last_order, first_out, last_out,
       CASE WHEN last_out + :grace < :today THEN 'lapsed'
            WHEN first_out < :today         THEN 'ran out, call'
            WHEN first_out < :today + 7     THEN 'remind now'
            ELSE 'has tablets' END AS status
FROM patient;
