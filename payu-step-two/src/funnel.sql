-- First-time approval and 14-day first payment, by group. Table and column names are my guess at a typical schema.
WITH first_review AS (
  SELECT merchant_id, MIN(reviewed_at) AS at FROM kyc_review GROUP BY merchant_id
), outcome AS (
  SELECT r.merchant_id, MAX(r.status = 'REJECTED') AS sent_back
  FROM kyc_review r JOIN first_review f ON f.merchant_id = r.merchant_id AND f.at = r.reviewed_at
  GROUP BY r.merchant_id
), paid AS (
  SELECT merchant_id, MIN(paid_at) AS at FROM payment WHERE status = 'SUCCESS' AND is_test = 0 GROUP BY merchant_id
)
SELECT m.test_group,
       COUNT(*)                                                        AS signups,
       COUNT(o.merchant_id)                                            AS reviewed,
       ROUND(100.0 * SUM(o.sent_back = 0) / COUNT(o.merchant_id), 1)   AS first_time_approval_pct,
       ROUND(100.0 * SUM(julianday(p.at) - julianday(m.signed_up_at) <= 14) / COUNT(*), 1) AS paid_in_14_days_pct
FROM merchant m
LEFT JOIN outcome o ON o.merchant_id = m.merchant_id
LEFT JOIN paid p    ON p.merchant_id = m.merchant_id
WHERE m.is_test = 0
GROUP BY m.test_group ORDER BY m.test_group;
