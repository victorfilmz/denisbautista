-- ============================================================================
-- Migración 002: Portal Público de Candidatos para Simpatizantes
-- Separado de `profiles` y `votantes` para mantener 0 fuga de datos internos.
-- ============================================================================

CREATE TABLE candidatos_publicos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  cargo TEXT NOT NULL CHECK (cargo IN ('alcaldesa', 'regidor')),
  nombre_completo TEXT NOT NULL,
  eslogan TEXT,
  telefono TEXT,
  whatsapp TEXT,
  zona TEXT,
  foto_url TEXT,
  biografia TEXT,
  propuestas JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array de strings: ["Propuesta 1", "Propuesta 2"]
  orden INTEGER NOT NULL DEFAULT 10,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_candidatos_publicos_cargo ON candidatos_publicos(cargo, orden);

ALTER TABLE candidatos_publicos ENABLE ROW LEVEL SECURITY;

-- Cualquier simpatizante (sin login) puede ver los candidatos activos
CREATE POLICY "candidatos_publicos_read_all"
  ON candidatos_publicos
  FOR SELECT
  USING (activo = true);

-- Solo la Alcaldesa puede crear, editar o desactivar perfiles públicos
CREATE POLICY "candidatos_publicos_write_alcaldesa"
  ON candidatos_publicos
  FOR ALL
  USING (get_my_role() = 'alcaldesa');
