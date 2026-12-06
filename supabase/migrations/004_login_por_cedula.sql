-- ============================================================================
-- Migración 004: Login por Cédula única (en lugar de teléfono)
-- ============================================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS cedula TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_profiles_cedula ON profiles(cedula);

-- Permitir que dos personas compartan teléfono si es necesario
ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_phone_key;
