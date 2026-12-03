CREATE TABLE identity_global_administrators (
  user_id uuid PRIMARY KEY REFERENCES identity_users(id),
  granted_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
