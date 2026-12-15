EXPLAIN (ANALYZE, BUFFERS)
SELECT c.id,c.slug,e.details,e.venue_snapshot
FROM catalog_studio_events e JOIN catalog_events c ON c.id=e.published_event_id
WHERE e.lifecycle_status='active' ORDER BY e.id;
EXPLAIN (ANALYZE, BUFFERS)
SELECT event_id,sector_id,capacity,sold_count,active_holds_count
FROM sector_inventory
WHERE event_id=ANY(ARRAY(SELECT published_event_id FROM catalog_studio_events WHERE lifecycle_status='active' AND published_event_id IS NOT NULL))
ORDER BY event_id,sector_id;
