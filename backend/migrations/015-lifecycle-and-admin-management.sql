ALTER TABLE catalog_studio_events
  ADD COLUMN IF NOT EXISTS lifecycle_status text NOT NULL DEFAULT 'active'
    CHECK (lifecycle_status IN ('active', 'archived', 'cancelled')),
  ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz NULL;

ALTER TABLE identity_users
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL;
