SELECT version(), current_setting('transaction_isolation') AS isolation;
SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public'
  AND tablename IN ('reservations','sector_inventory','catalog_sectors','payments','outbox_events','tickets','access_admissions')
  ORDER BY tablename,indexname;
SELECT datname,numbackends,xact_commit,xact_rollback,blks_read,blks_hit,deadlocks
  FROM pg_stat_database WHERE datname=current_database();
SELECT count(*) FILTER (WHERE sold_count+active_holds_count>capacity) AS violated_sectors
  FROM sector_inventory;
SELECT status,count(*) FROM reservations GROUP BY status ORDER BY status;
EXPLAIN (ANALYZE,BUFFERS)
  SELECT event_id,sector_id FROM reservations WHERE status='PENDING_PAYMENT' AND expires_at<=statement_timestamp();
EXPLAIN (ANALYZE,BUFFERS)
  SELECT capacity,sold_count,active_holds_count FROM sector_inventory
  WHERE event_id='demo-f2-the-1975-aforo-sessions' AND sector_id='general';
EXPLAIN (ANALYZE,BUFFERS)
  SELECT e.id,e.slug,e.title,
    COALESCE(json_agg(json_build_object('id',s.id,'name',s.name,'priceCents',s.price_cents) ORDER BY s.id)
      FILTER (WHERE s.id IS NOT NULL), '[]') AS sectors
  FROM catalog_events e LEFT JOIN catalog_sectors s ON e.id=s.event_id
  WHERE e.id NOT LIKE 'load-%' GROUP BY e.id ORDER BY e.slug;
