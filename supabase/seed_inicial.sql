-- ============================================================================
-- Seed Inicial: Candidata a Alcaldesa (Dueña del Sistema — Nivel 1)
-- Ejecutar en Supabase SQL Editor después de las migraciones 001 a 004
-- ============================================================================

INSERT INTO candidatos_publicos (
  cargo,
  nombre_completo,
  eslogan,
  telefono,
  whatsapp,
  zona,
  biografia,
  propuestas,
  orden,
  activo
) VALUES (
  'alcaldesa',
  'Denis Bautista',
  'Más obras, más orden y tecnología al servicio de la gente',
  NULL,
  NULL,
  'Municipio Completo',
  'Candidata a Alcaldesa por el Partido Revolucionario Moderno (PRM).',
  '["Iluminación LED y seguridad ciudadana en todos los sectores.", "Bacheo permanente y drenaje pluvial.", "Centros tecnológicos y primer empleo para la juventud.", "Recogida de basura con rutas GPS en tiempo real."]'::jsonb,
  1,
  true
)
ON CONFLICT (cargo, nombre_completo) DO NOTHING;
