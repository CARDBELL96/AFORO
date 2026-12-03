CREATE TABLE identity_organizations (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120)
);
CREATE TABLE identity_memberships (
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  user_id uuid NOT NULL REFERENCES identity_users(id),
  role text NOT NULL CHECK (role IN ('ORGANIZER','GATE_OPERATOR')),
  PRIMARY KEY (organization_id,user_id)
);
CREATE INDEX identity_memberships_user ON identity_memberships(user_id);
CREATE TABLE catalog_venues (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  details jsonb NOT NULL CHECK (jsonb_typeof(details)='object'),
  UNIQUE (organization_id,id)
);
CREATE TABLE catalog_studio_events (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  venue_id uuid,
  details jsonb NOT NULL CHECK (jsonb_typeof(details)='object'),
  published_event_id text UNIQUE REFERENCES catalog_events(id),
  venue_snapshot jsonb,
  UNIQUE (organization_id,id),
  FOREIGN KEY (organization_id,venue_id) REFERENCES catalog_venues(organization_id,id)
);
CREATE INDEX catalog_studio_events_org ON catalog_studio_events(organization_id);
CREATE TABLE catalog_media (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  media_type text NOT NULL CHECK (media_type IN ('image/jpeg','image/png','image/webp')),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 16 AND 2097152)
);
CREATE INDEX catalog_media_organization ON catalog_media(organization_id);
CREATE TABLE access_gate_assignments (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL,
  studio_event_id uuid NOT NULL,
  gate text NOT NULL,
  sector_id text NOT NULL,
  FOREIGN KEY (organization_id,user_id) REFERENCES identity_memberships(organization_id,user_id),
  FOREIGN KEY (organization_id,studio_event_id) REFERENCES catalog_studio_events(organization_id,id),
  UNIQUE (organization_id,user_id,studio_event_id,gate,sector_id)
);
CREATE INDEX access_assignments_user ON access_gate_assignments(user_id);
CREATE TABLE access_gate_log (
  attempt_id uuid PRIMARY KEY REFERENCES access_attempts(attempt_id),
  assignment_id uuid NOT NULL REFERENCES access_gate_assignments(id),
  scanned_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX access_gate_log_assignment ON access_gate_log(assignment_id,scanned_at DESC);
CREATE TABLE ticket_revocations (
  ticket_id uuid PRIMARY KEY REFERENCES tickets(id),
  revoked_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
ALTER TABLE payments ADD COLUMN created_at timestamptz;
ALTER TABLE payments ALTER COLUMN created_at SET DEFAULT statement_timestamp();
CREATE INDEX payment_outbox_event ON outbox_events ((payload->>'eventId'));
