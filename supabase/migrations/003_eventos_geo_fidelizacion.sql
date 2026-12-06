-- ============================================================================
-- Migración 003: Geolocalización Anti-Fraude y Control de Eventos/Juramentaciones
-- ============================================================================

-- 1. Geolocalización en registros de dirigentes
ALTER TABLE registros_dirigentes
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

-- Actualizar RPC registrar_votante_seguro para aceptar coordenadas GPS opcionales
CREATE OR REPLACE FUNCTION public.registrar_votante_seguro(
  p_cedula TEXT,
  p_nombre_completo TEXT,
  p_whatsapp TEXT DEFAULT NULL,
  p_codigo_colegio TEXT DEFAULT NULL,
  p_nombre_recinto TEXT DEFAULT NULL,
  p_necesita_transporte BOOLEAN DEFAULT false,
  p_direccion_recogida TEXT DEFAULT NULL,
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user profiles%ROWTYPE;
  v_votante_id UUID;
  v_es_duplicado BOOLEAN := false;
  v_colegio_id UUID;
  v_recinto_id UUID;
  v_cedula_norm TEXT;
BEGIN
  SELECT * INTO v_user FROM profiles WHERE id = auth.uid() AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no autorizado o desactivado';
  END IF;

  v_cedula_norm := regexp_replace(trim(p_cedula), '[^0-9]', '', 'g');
  IF length(v_cedula_norm) = 11 THEN
    v_cedula_norm := substr(v_cedula_norm, 1, 3) || '-' || substr(v_cedula_norm, 4, 7) || '-' || substr(v_cedula_norm, 11, 1);
  ELSE
    v_cedula_norm := trim(p_cedula);
  END IF;

  IF p_codigo_colegio IS NOT NULL AND trim(p_codigo_colegio) <> '' THEN
    SELECT id, recinto_id INTO v_colegio_id, v_recinto_id
    FROM colegios_electorales
    WHERE codigo_colegio = trim(p_codigo_colegio)
    LIMIT 1;
  END IF;

  SELECT id INTO v_votante_id FROM votantes WHERE cedula = v_cedula_norm;

  IF v_votante_id IS NULL THEN
    INSERT INTO votantes (
      cedula, nombre_completo, whatsapp, colegio_id, recinto_id,
      codigo_colegio_raw, nombre_recinto_raw, necesita_transporte,
      direccion_recogida, estado_transporte
    ) VALUES (
      v_cedula_norm, trim(p_nombre_completo), trim(p_whatsapp), v_colegio_id, v_recinto_id,
      trim(p_codigo_colegio), trim(p_nombre_recinto), p_necesita_transporte,
      trim(p_direccion_recogida),
      CASE WHEN p_necesita_transporte THEN 'pendiente'::transporte_estado ELSE 'no_aplica'::transporte_estado END
    )
    RETURNING id INTO v_votante_id;
  ELSE
    v_es_duplicado := true;
    UPDATE votantes
    SET
      whatsapp = COALESCE(NULLIF(whatsapp, ''), NULLIF(trim(p_whatsapp), '')),
      necesita_transporte = necesita_transporte OR p_necesita_transporte,
      estado_transporte = CASE
        WHEN (necesita_transporte OR p_necesita_transporte) AND estado_transporte = 'no_aplica' THEN 'pendiente'::transporte_estado
        ELSE estado_transporte
      END,
      updated_at = now()
    WHERE id = v_votante_id;
  END IF;

  INSERT INTO registros_dirigentes (
    votante_id, dirigente_id, coordinador_id, regidor_id, es_duplicado, lat, lng
  ) VALUES (
    v_votante_id,
    v_user.id,
    CASE WHEN v_user.role = 'dirigente' THEN v_user.parent_id ELSE NULL END,
    v_user.regidor_id,
    v_es_duplicado,
    p_lat,
    p_lng
  )
  ON CONFLICT (votante_id, dirigente_id) DO NOTHING;

  RETURN jsonb_build_object(
    'votante_id', v_votante_id,
    'cedula', v_cedula_norm,
    'es_duplicado', v_es_duplicado,
    'mensaje', CASE
      WHEN v_es_duplicado THEN 'Votante guardado en tu lista (ya figuraba en la campaña; no se contará doble).'
      ELSE 'Votante registrado exitosamente.'
    END
  );
END;
$$;

-- 2. Eventos y Juramentaciones con Check-in QR
CREATE TABLE IF NOT EXISTS eventos_campana (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'reunion', -- 'juramentacion' | 'reunion' | 'juventud' | 'mujeres'
  lugar TEXT,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now(),
  codigo_qr TEXT NOT NULL UNIQUE,
  activo BOOLEAN NOT NULL DEFAULT true,
  creado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS asistencias_eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id UUID NOT NULL REFERENCES eventos_campana(id) ON DELETE CASCADE,
  cedula TEXT NOT NULL,
  nombre_completo TEXT NOT NULL,
  telefono TEXT,
  dirigente_referencia TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (evento_id, cedula)
);

ALTER TABLE eventos_campana ENABLE ROW LEVEL SECURITY;
ALTER TABLE asistencias_eventos ENABLE ROW LEVEL SECURITY;

-- Lectura pública de eventos activos para la página de check-in QR
CREATE POLICY "eventos_read_active" ON eventos_campana FOR SELECT USING (activo = true);
CREATE POLICY "eventos_all_alcaldesa" ON eventos_campana FOR ALL USING (get_my_role() = 'alcaldesa');

-- Check-in público permitido en eventos activos; lectura solo Alcaldesa
CREATE POLICY "asistencias_insert_public" ON asistencias_eventos FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM eventos_campana e WHERE e.id = evento_id AND e.activo = true)
);
CREATE POLICY "asistencias_all_alcaldesa" ON asistencias_eventos FOR ALL USING (get_my_role() = 'alcaldesa');
