ALTER TABLE identity_users ADD COLUMN administrative_suspended_at timestamptz;
ALTER TABLE identity_organizations ADD COLUMN administrative_suspended_at timestamptz;

CREATE TABLE identity_organization_owners (
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL,
  PRIMARY KEY (organization_id,user_id),
  FOREIGN KEY (organization_id,user_id) REFERENCES identity_memberships(organization_id,user_id)
);

INSERT INTO identity_organization_owners(organization_id,user_id)
SELECT organization_id,min(user_id::text)::uuid FROM identity_memberships
WHERE role='ORGANIZER' AND suspended_at IS NULL AND revoked_at IS NULL
GROUP BY organization_id HAVING count(*)=1;

CREATE TABLE identity_global_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES identity_users(id),
  action text NOT NULL,
  target_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
