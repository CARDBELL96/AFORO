CREATE TABLE IF NOT EXISTS catalog_events (
  id text PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL
);
CREATE TABLE IF NOT EXISTS catalog_sectors (
  event_id text NOT NULL REFERENCES catalog_events(id), id text NOT NULL, name text NOT NULL,
  price_cents integer NOT NULL CHECK(price_cents>=0), PRIMARY KEY(event_id,id)
);
CREATE TABLE IF NOT EXISTS sector_inventory (
  event_id text NOT NULL, sector_id text NOT NULL, capacity integer NOT NULL CHECK(capacity>=0),
  sold_count integer NOT NULL DEFAULT 0 CHECK(sold_count>=0),
  active_holds_count integer NOT NULL DEFAULT 0 CHECK(active_holds_count>=0),
  PRIMARY KEY(event_id,sector_id), CHECK (sold_count+active_holds_count<=capacity)
);
CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY, buyer_id uuid NOT NULL, event_id text NOT NULL, sector_id text NOT NULL,
  quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 4), unit_cents integer NOT NULL CHECK(unit_cents>=0),
  idempotency_key text NOT NULL, expires_at timestamptz NOT NULL,
  status text NOT NULL CHECK(status IN ('PENDING_PAYMENT','CONFIRMED','EXPIRED')),
  UNIQUE(buyer_id,idempotency_key),
  FOREIGN KEY(event_id,sector_id) REFERENCES sector_inventory(event_id,sector_id)
);
CREATE INDEX IF NOT EXISTS reservation_expiry ON reservations(expires_at) WHERE status='PENDING_PAYMENT';
CREATE INDEX IF NOT EXISTS reservation_buyer_event ON reservations(buyer_id,event_id);
CREATE INDEX IF NOT EXISTS reservation_sector ON reservations(event_id,sector_id) WHERE status='PENDING_PAYMENT';
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY, reservation_id uuid UNIQUE NOT NULL, buyer_id uuid NOT NULL,
  idempotency_key text NOT NULL, method text NOT NULL, total_cents integer NOT NULL,
  UNIQUE(buyer_id,idempotency_key)
);
CREATE TABLE IF NOT EXISTS outbox_events (
  id uuid PRIMARY KEY, payload jsonb NOT NULL, processed_at timestamptz
);
CREATE TABLE IF NOT EXISTS ticket_keys (
  event_id text PRIMARY KEY, private_pem text NOT NULL, public_pem text NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY, order_id uuid NOT NULL, ordinal integer NOT NULL, event_id text NOT NULL,
  sector_id text NOT NULL, token text NOT NULL, UNIQUE(order_id,ordinal)
);
CREATE TABLE IF NOT EXISTS access_attempts (
  attempt_id uuid PRIMARY KEY, ticket_id uuid NOT NULL, admitted boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS access_admissions (
  ticket_id uuid PRIMARY KEY, admitted_at timestamptz NOT NULL DEFAULT now()
);
