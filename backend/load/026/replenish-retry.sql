BEGIN;
DO $$
BEGIN
  IF current_database() <> 'aforo_national_test'
     OR (SELECT count(*) FROM identity_users WHERE email LIKE 'buyer-026-%@aforo.example') <> 5000
     OR (SELECT count(*) FROM catalog_studio_events WHERE published_event_id IS NOT NULL AND lifecycle_status = 'active') <> 200 THEN
    RAISE EXCEPTION 'La reposición requiere el catálogo sintético de la fase 026';
  END IF;
END $$;
WITH eligible AS (
  SELECT i.event_id, i.sector_id, i.capacity
  FROM sector_inventory i
  JOIN catalog_studio_events e ON e.published_event_id = i.event_id
  WHERE e.lifecycle_status = 'active' AND i.capacity > 0
), replenished AS (
  UPDATE sector_inventory i SET capacity = i.capacity + 200
  FROM eligible e WHERE e.event_id = i.event_id AND e.sector_id = i.sector_id
  RETURNING i.event_id, e.capacity AS capacity_before, i.capacity AS capacity_after
)
SELECT count(DISTINCT event_id) AS events, count(*) AS sectors,
       sum(capacity_before) AS capacity_before, sum(capacity_after) AS capacity_after
FROM replenished;
COMMIT;
