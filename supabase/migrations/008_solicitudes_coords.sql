-- ============================================================================
-- Migración 008: coordenadas en solicitudes de candidatos
-- ----------------------------------------------------------------------------
-- La API /api/solicitudes guarda lat/lng (el formulario exige GPS), pero la
-- tabla creada en 005 no tenía esas columnas y el insert fallaba. Se agregan
-- con validación de rango en la aplicación (zod).
-- ============================================================================

ALTER TABLE solicitudes_candidatos
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

COMMENT ON COLUMN solicitudes_candidatos.lat IS 'Latitud GPS del candidato (opcional en filas antiguas)';
COMMENT ON COLUMN solicitudes_candidatos.lng IS 'Longitud GPS del candidato (opcional en filas antiguas)';