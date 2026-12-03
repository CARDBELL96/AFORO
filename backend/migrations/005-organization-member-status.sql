ALTER TABLE identity_memberships ADD COLUMN suspended_at timestamptz;

CREATE TABLE identity_membership_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  actor_id uuid NOT NULL REFERENCES identity_users(id),
  member_id uuid NOT NULL REFERENCES identity_users(id),
  suspended boolean NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
