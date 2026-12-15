DO $$
BEGIN
  IF current_database() <> 'aforo_national_test'
     OR (SELECT count(*) FROM catalog_studio_events WHERE published_event_id IS NOT NULL AND lifecycle_status='active') <> 200
     OR (SELECT count(*) FROM identity_users WHERE email LIKE 'buyer-026-%@aforo.example') <> 5000
     OR EXISTS (SELECT FROM reservations) THEN
    RAISE EXCEPTION 'Se requiere la base sintética inicial sin reservas de la fase 027';
  END IF;
END $$;
UPDATE sector_inventory SET capacity=greatest(capacity,400) WHERE capacity>0;
