CREATE TABLE identity_users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  display_name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'FAN' CHECK (role IN ('FAN', 'GATE_OPERATOR')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE identity_sessions (
  digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES identity_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX identity_sessions_user ON identity_sessions(user_id);
CREATE INDEX identity_sessions_expiry ON identity_sessions(expires_at);

CREATE TABLE identity_challenges (
  user_id uuid NOT NULL REFERENCES identity_users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  digest text NOT NULL,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  PRIMARY KEY (user_id, purpose)
);
CREATE UNIQUE INDEX identity_reset_digest ON identity_challenges(digest) WHERE purpose = 'reset';

CREATE TABLE identity_limits (
  bucket text PRIMARY KEY,
  count integer NOT NULL CHECK (count > 0),
  expires_at timestamptz NOT NULL
);
CREATE INDEX identity_limits_expiry ON identity_limits(expires_at);

CREATE TABLE identity_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES identity_users(id) ON DELETE SET NULL,
  action text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ticket_wallet_entries (
  ticket_id uuid PRIMARY KEY REFERENCES tickets(id),
  buyer_id uuid NOT NULL,
  unit_cents integer NOT NULL CHECK (unit_cents >= 0),
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_wallet_buyer ON ticket_wallet_entries(buyer_id, issued_at DESC);
