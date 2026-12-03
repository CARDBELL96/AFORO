ALTER TABLE identity_users
  ADD COLUMN IF NOT EXISTS administratively_activated_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS temporary_password_expires_at timestamptz NULL;
