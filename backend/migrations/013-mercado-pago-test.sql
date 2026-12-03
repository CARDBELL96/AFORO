CREATE TABLE payment_sandbox_orders (
  reservation_id uuid PRIMARY KEY REFERENCES reservations(id),
  buyer_id uuid NOT NULL,
  attempt_id uuid NOT NULL UNIQUE,
  provider_order_id text UNIQUE,
  checkout_url text,
  total_cents integer NOT NULL CHECK (total_cents>0),
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','paid','expired')),
  paid_order_id uuid REFERENCES payments(id)
);
