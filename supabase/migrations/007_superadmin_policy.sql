-- ============================================================================
-- Migración 007: política de superadmin para solicitudes de candidatos
-- ----------------------------------------------------------------------------
-- PostgreSQL no permite usar un nuevo valor de un enum en la misma transacción
-- en la que se agrega (ERROR: unsafe use of new value). Por eso la política va
-- en una migración separada, después de 005.
-- ============================================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'superadmin';

CREATE POLICY "solicitudes_all_superadmin"
  ON solicitudes_candidatos
  FOR ALL
  USING (get_my_role() = 'superadmin');