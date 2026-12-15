SELECT current_database() AS database, current_setting('server_version') AS postgres_version;
SELECT count(*) AS published FROM catalog_studio_events WHERE published_event_id IS NOT NULL AND lifecycle_status='active';
SELECT count(*) AS synthetic_users FROM identity_users WHERE email LIKE 'buyer-026-%@aforo.example';
SELECT count(*) AS invalid_inventory FROM sector_inventory WHERE capacity<0 OR sold_count<0 OR active_holds_count<0 OR sold_count+active_holds_count>capacity;
SELECT count(*) AS duplicate_payments FROM (SELECT reservation_id FROM payments GROUP BY reservation_id HAVING count(*)>1) AS duplicate;
SELECT count(*) AS duplicate_issuance FROM (SELECT order_id,ordinal FROM tickets GROUP BY order_id,ordinal HAVING count(*)>1) AS duplicate;
SELECT count(*) AS duplicate_admission FROM (SELECT ticket_id FROM access_admissions GROUP BY ticket_id HAVING count(*)>1) AS duplicate;
SELECT count(*) AS wrong_wallet_owner FROM ticket_wallet_entries w JOIN tickets t ON t.id=w.ticket_id JOIN payments p ON p.id=t.order_id WHERE w.buyer_id<>p.buyer_id;
SELECT count(*) AS inconsistent_holds FROM sector_inventory i
LEFT JOIN (SELECT event_id, sector_id, sum(quantity) AS quantity FROM reservations WHERE status='PENDING_PAYMENT' GROUP BY 1,2) r
ON r.event_id=i.event_id AND r.sector_id=i.sector_id WHERE i.active_holds_count<>coalesce(r.quantity,0);
SELECT datname,numbackends,xact_commit,xact_rollback,deadlocks,blk_read_time,blk_write_time FROM pg_stat_database WHERE datname=current_database();
SELECT state,wait_event_type,wait_event,count(*) FROM pg_stat_activity WHERE datname=current_database() GROUP BY 1,2,3;
SELECT e.title,e.id,i.capacity,i.sold_count,i.active_holds_count,
 (SELECT count(*) FROM reservations r WHERE r.event_id=e.id) AS reservations,
 (SELECT count(*) FROM payments p JOIN reservations r ON r.id=p.reservation_id WHERE r.event_id=e.id) AS payments,
 (SELECT count(*) FROM tickets t WHERE t.event_id=e.id) AS tickets,
 (SELECT count(*) FROM access_admissions a JOIN tickets t ON a.ticket_id=t.id WHERE t.event_id=e.id) AS admissions
FROM catalog_events e JOIN sector_inventory i ON e.id=i.event_id WHERE e.id LIKE 'load-026-%' ORDER BY e.title;
SELECT count(*) AS confirmed_without_payment FROM reservations r WHERE r.status='CONFIRMED' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.reservation_id=r.id);
SELECT count(*) AS orphan_or_invalid_ticket FROM tickets t LEFT JOIN payments p ON p.id=t.order_id
LEFT JOIN reservations r ON r.id=p.reservation_id WHERE r.id IS NULL OR t.event_id<>r.event_id OR t.sector_id<>r.sector_id;
SELECT count(*) AS pending_outbox FROM outbox_events WHERE processed_at IS NULL;
