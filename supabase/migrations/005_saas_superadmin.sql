-- ============================================================================
-- Migración 005: Modo Comercial SaaS Multi-Campaña y Rol Superadministrador
-- ============================================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'superadmin';

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS campana_id UUID;
ALTER TABLE votantes ADD COLUMN IF NOT EXISTS campana_id UUID;

CREATE TABLE IF NOT EXISTS solicitudes_candidatos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre_completo TEXT NOT NULL,
  cedula TEXT NOT NULL,
  cargo TEXT NOT NULL CHECK (cargo IN ('alcalde', 'regidor', 'diputado', 'senador')),
  demarcacion TEXT NOT NULL,
  telefono TEXT NOT NULL,
  email TEXT,
  partido TEXT NOT NULL DEFAULT 'PRM',
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'rechazado', 'suspendido')),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON solicitudes_candidatos(estado);

ALTER TABLE solicitudes_candidatos ENABLE ROW LEVEL SECURITY;

-- Cualquier candidato puede enviar su solicitud desde /solicitar-acceso
CREATE POLICY "solicitudes_insert_public"
  ON solicitudes_candidatos FOR INSERT WITH CHECK (true);

-- Solo el superadmin gestiona las solicitudes.
-- La política va en 007_superadmin_policy.sql: PostgreSQL no permite usar el
-- nuevo valor del enum 'superadmin' en la misma transacción donde se agrega.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
