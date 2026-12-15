-- Spec Kit 030: Extensión aditiva de perfil profesional para cuentas Studio y Access
-- Reutiliza identity_users sin duplicar cuentas ni inventar documentos para usuarios existentes.

ALTER TABLE identity_users
  ADD COLUMN IF NOT EXISTS first_name text CHECK (first_name IS NULL OR length(btrim(first_name)) BETWEEN 1 AND 80),
  ADD COLUMN IF NOT EXISTS last_name text CHECK (last_name IS NULL OR length(btrim(last_name)) BETWEEN 1 AND 80),
  ADD COLUMN IF NOT EXISTS document_type text CHECK (document_type IS NULL OR document_type IN ('DNI', 'CE', 'PASAPORTE', 'OTRO')),
  ADD COLUMN IF NOT EXISTS document_number text CHECK (document_number IS NULL OR document_number ~ '^[A-Za-z0-9-]{4,24}$'),
  ADD COLUMN IF NOT EXISTS job_title text CHECK (job_title IS NULL OR length(btrim(job_title)) BETWEEN 1 AND 80);

ALTER TABLE identity_users
  DROP CONSTRAINT IF EXISTS identity_users_document_pair_check;

ALTER TABLE identity_users
  ADD CONSTRAINT identity_users_document_pair_check
  CHECK (document_number IS NULL OR document_type IS NOT NULL);
