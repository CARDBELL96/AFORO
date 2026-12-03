ALTER TABLE access_gate_assignments
  ADD COLUMN revoked_at timestamptz,
  ADD COLUMN revoked_by uuid;
