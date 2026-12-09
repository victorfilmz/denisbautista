-- ============================================================================
-- Migración 006: Corrección de duplicados por dirigente + validaciones
-- ----------------------------------------------------------------------------
-- Problema corregido:
--   La versión anterior marcaba como duplicado a CUALQUIER votante que ya
--   existiera en la campaña, incluso si el dirigente actual aún no lo había
--   registrado en su lista. Eso excluía votantes válidos de los conteos y
--   paneles. Ahora "duplicado" significa que ESE dirigente ya registro ese
--   votante; si el votante existía pero era nuevo para el dirigente, se
--   asocia a su lista con es_duplicado = false.
--   Además se devuelve 'es_nuevo' para que el backend no envíe la bienvenida
--   WhatsApp a un votante que ya existía.
--   Se valida cédula de 11 dígitos, nombre, WhatsApp y rango GPS.
-- ============================================================================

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
  v_relacion_id UUID;
  v_rows INTEGER;
  v_es_duplicado BOOLEAN := false;
  v_es_nuevo BOOLEAN := false;
  v_colegio_id UUID;
  v_recinto_id UUID;
  v_cedula_norm TEXT;
  v_nombre TEXT;
  v_whatsapp TEXT;
  v_codigo TEXT;
  v_recinto TEXT;
  v_direccion TEXT;
BEGIN
  SELECT * INTO v_user FROM profiles WHERE id = auth.uid() AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no autorizado o desactivado';
  END IF;

  v_nombre := trim(coalesce(p_nombre_completo, ''));
  IF length(v_nombre) < 2 THEN
    RAISE EXCEPTION 'El nombre completo es obligatorio (mínimo 2 caracteres)';
  END IF;
  IF length(v_nombre) > 200 THEN
    RAISE EXCEPTION 'El nombre completo es demasiado largo (máximo 200 caracteres)';
  END IF;

  v_cedula_norm := regexp_replace(trim(coalesce(p_cedula, '')), '[^0-9]', '', 'g');
  IF length(v_cedula_norm) <> 11 THEN
    RAISE EXCEPTION 'Cédula inválida: debe tener exactamente 11 dígitos';
  END IF;
  v_cedula_norm := substr(v_cedula_norm, 1, 3) || '-' ||
                   substr(v_cedula_norm, 4, 7) || '-' ||
                   substr(v_cedula_norm, 11, 1);

  v_whatsapp := NULLIF(trim(coalesce(p_whatsapp, '')), '');
  IF v_whatsapp IS NOT NULL THEN
    IF length(regexp_replace(v_whatsapp, '[^0-9]', '', 'g')) NOT BETWEEN 7 AND 15 THEN
      RAISE EXCEPTION 'WhatsApp inválido';
    END IF;
  END IF;

  IF p_lat IS NULL OR p_lng IS NULL THEN
    RAISE EXCEPTION 'Ubicación GPS obligatoria para registrar votantes';
  END IF;
  IF p_lat < -90 OR p_lat > 90 THEN
    RAISE EXCEPTION 'Latitud GPS inválida';
  END IF;
  IF p_lng < -180 OR p_lng > 180 THEN
    RAISE EXCEPTION 'Longitud GPS inválida';
  END IF;

  v_codigo := NULLIF(trim(coalesce(p_codigo_colegio, '')), '');
  v_recinto := NULLIF(trim(coalesce(p_nombre_recinto, '')), '');
  v_direccion := NULLIF(trim(coalesce(p_direccion_recogida, '')), '');

  IF v_codigo IS NOT NULL THEN
    SELECT id, recinto_id INTO v_colegio_id, v_recinto_id
    FROM colegios_electorales
    WHERE codigo_colegio = v_codigo
    LIMIT 1;
    IF v_colegio_id IS NULL THEN
      RAISE EXCEPTION 'Código de colegio inválido';
    END IF;
  END IF;

  -- Insertar o localizar el votante. El UNIQUE(cedula) evita duplicados incluso
  -- con dos dirigentes/requests concurrentes.
  INSERT INTO votantes (
    cedula, nombre_completo, whatsapp, colegio_id, recinto_id,
    codigo_colegio_raw, nombre_recinto_raw, necesita_transporte,
    direccion_recogida, estado_transporte
  )
  VALUES (
    v_cedula_norm, v_nombre, v_whatsapp, v_colegio_id, v_recinto_id,
    v_codigo, v_recinto, p_necesita_transporte,
    v_direccion,
    CASE WHEN p_necesita_transporte THEN 'pendiente'::transporte_estado
         ELSE 'no_aplica'::transporte_estado END
  )
  ON CONFLICT (cedula) DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 1 THEN
    v_es_nuevo := true;
    SELECT id INTO v_votante_id FROM votantes WHERE cedula = v_cedula_norm;
  ELSE
    v_es_nuevo := false;
    SELECT id INTO v_votante_id FROM votantes WHERE cedula = v_cedula_norm;

    UPDATE votantes
    SET
      whatsapp = COALESCE(NULLIF(whatsapp, ''), v_whatsapp),
      necesita_transporte = necesita_transporte OR p_necesita_transporte,
      estado_transporte = CASE
        WHEN (necesita_transporte OR p_necesita_transporte)
             AND estado_transporte = 'no_aplica' THEN 'pendiente'::transporte_estado
        ELSE estado_transporte
      END,
      updated_at = now()
    WHERE id = v_votante_id;
  END IF;

  -- La relación dirigente-votante es la que define duplicado real.
  INSERT INTO registros_dirigentes (
    votante_id, dirigente_id, coordinador_id, regidor_id,
    es_duplicado, lat, lng
  )
  VALUES (
    v_votante_id,
    v_user.id,
    CASE WHEN v_user.role = 'dirigente' THEN v_user.parent_id ELSE NULL END,
    v_user.regidor_id,
    false,
    p_lat,
    p_lng
  )
  ON CONFLICT (votante_id, dirigente_id) DO NOTHING
  RETURNING id INTO v_relacion_id;

  IF v_relacion_id IS NULL THEN
    v_es_duplicado := true;
  END IF;

  RETURN jsonb_build_object(
    'votante_id', v_votante_id,
    'cedula', v_cedula_norm,
    'es_duplicado', v_es_duplicado,
    'es_nuevo', v_es_nuevo,
    'mensaje', CASE
      WHEN v_es_duplicado THEN 'Este dirigente ya registró este votante.'
      WHEN v_es_nuevo THEN 'Votante registrado exitosamente.'
      ELSE 'Votante existía en la campaña; se asoció a tu lista sin duplicar.'
    END
  );
END;
$$;