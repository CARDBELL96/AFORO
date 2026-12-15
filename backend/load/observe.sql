\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT
  (SELECT count(*) FROM sector_inventory WHERE sold_count < 0 OR active_holds_count < 0 OR sold_count + active_holds_count > capacity) AS inventory_violations,
  (SELECT count(*) FROM (SELECT reservation_id FROM payments GROUP BY reservation_id HAVING count(*) > 1) conflicts) AS duplicate_orders,
  (SELECT count(*) FROM (SELECT order_id, ordinal FROM tickets GROUP BY order_id, ordinal HAVING count(*) > 1) conflicts) AS duplicate_issues,
  (SELECT count(*) FROM (SELECT ticket_id FROM access_admissions GROUP BY ticket_id HAVING count(*) > 1) conflicts) AS duplicate_admissions;
SELECT state, wait_event_type, count(*) AS connections FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid()
GROUP BY state, wait_event_type ORDER BY state, wait_event_type;
EXPLAIN (ANALYZE, BUFFERS)
SELECT DISTINCT event_id, sector_id FROM reservations
WHERE status = 'PENDING_PAYMENT' AND expires_at <= statement_timestamp();
EXPLAIN (ANALYZE, BUFFERS)
SELECT payload FROM outbox_events WHERE processed_at IS NULL LIMIT 100;
ROLLBACK;
