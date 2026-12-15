ALTER TABLE identity_users
  ADD COLUMN residence_city text CHECK (length(residence_city) BETWEEN 1 AND 100),
  ADD COLUMN music_preferences text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(music_preferences) <= 10);

CREATE TABLE identity_email_changes (
  user_id uuid PRIMARY KEY REFERENCES identity_users(id) ON DELETE CASCADE,
  email text NOT NULL,
  digest text NOT NULL,
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts BETWEEN 0 AND 5)
);
