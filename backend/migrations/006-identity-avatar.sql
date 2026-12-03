ALTER TABLE identity_users ADD COLUMN avatar text CHECK (avatar IS NULL OR length(avatar) <= 65536);
