CREATE TABLE identity_organization_invitations (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES identity_organizations(id),
  created_by uuid NOT NULL REFERENCES identity_users(id),
  email text NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('ORGANIZER','GATE_OPERATOR')),
  digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES identity_users(id),
  accepted_by uuid REFERENCES identity_users(id)
);
CREATE INDEX identity_organization_invitations_org ON identity_organization_invitations(organization_id, expires_at DESC);
