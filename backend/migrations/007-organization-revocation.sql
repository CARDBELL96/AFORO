ALTER TABLE identity_memberships ADD COLUMN revoked_at timestamptz;
ALTER TABLE identity_membership_audit ADD COLUMN revoked boolean NOT NULL DEFAULT false;
