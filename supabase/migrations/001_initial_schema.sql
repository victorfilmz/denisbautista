-- ============================================================================
-- Sistema de Logística y Estructura Electoral
-- Migración Inicial: Esquema, Índices, Funciones RPC y Seguridad RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUMS
CREATE TYPE user_role AS ENUM (
  'alcaldesa',
  'regidor',
  'coordinador',
  'dirigente',
  'call_center',
  'chofer',
  'delegado'
);

CREATE TYPE verificacion_estado AS ENUM ('pendiente', 'verificado', 'dudoso');
CREATE TYPE transporte_estado AS ENUM ('no_aplica', 'pendiente', 'recogido', 'en_recinto');
CREATE TYPE mensaje_estado AS ENUM ('pendiente', 'enviado', 'fallido');

-- 2. CATÁLOGO ELECTORAL
CREATE TABLE zonas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL UNIQUE,
  codigo TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE recintos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zona_id UUID REFERENCES zonas(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL,
  direccion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE colegios_electorales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recinto_id UUID REFERENCES recintos(id) ON DELETE CASCADE,
  codigo_colegio TEXT NOT NULL UNIQUE,
  meta_votos INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. PERFILES Y JERARQUÍA PIRAMIDAL
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE,
  email TEXT,
  parent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  regidor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  zona_id UUID REFERENCES zonas(id) ON DELETE SET NULL,
  meta_votantes INTEGER NOT NULL DEFAULT 25,
  is_active BOOLEAN NOT NULL DEFAULT true,
  active_session_id TEXT,
  pin_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_parent ON profiles(parent_id);
CREATE INDEX idx_profiles_regidor ON profiles(regidor_id);
CREATE INDEX idx_profiles_phone ON profiles(phone);

-- 4. VOTANTES (REGISTRO ÚNICO POR CÉDULA)
CREATE TABLE votantes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cedula TEXT NOT NULL UNIQUE, -- Normalizada: 001-1234567-8
  nombre_completo TEXT NOT NULL,
  whatsapp TEXT,
  colegio_id UUID REFERENCES colegios_electorales(id) ON DELETE SET NULL,
  recinto_id UUID REFERENCES recintos(id) ON DELETE SET NULL,
  codigo_colegio_raw TEXT,
  nombre_recinto_raw TEXT,
  necesita_transporte BOOLEAN NOT NULL DEFAULT false,
  direccion_recogida TEXT,
  estado_verificacion verificacion_estado NOT NULL DEFAULT 'pendiente',
  ya_voto BOOLEAN NOT NULL DEFAULT false,
  hora_voto TIMESTAMPTZ,
  estado_transporte transporte_estado NOT NULL DEFAULT 'no_aplica',
  chofer_asignado_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_votantes_cedula ON votantes(cedula);
CREATE INDEX idx_votantes_colegio ON votantes(colegio_id);
CREATE INDEX idx_votantes_recinto ON votantes(recinto_id);
CREATE INDEX idx_votantes_verificacion ON votantes(estado_verificacion);
CREATE INDEX idx_votantes_transporte ON votantes(necesita_transporte, estado_transporte);
CREATE INDEX idx_votantes_ya_voto ON votantes(ya_voto);

-- 5. REGISTROS DE DIRIGENTES (CONTROL DE DUPLICADOS SIN FUGA)
CREATE TABLE registros_dirigentes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  votante_id UUID NOT NULL REFERENCES votantes(id) ON DELETE CASCADE,
  dirigente_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  coordinador_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  regidor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  es_duplicado BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (votante_id, dirigente_id)
);

CREATE INDEX idx_registros_dirigente ON registros_dirigentes(dirigente_id);
CREATE INDEX idx_registros_coordinador ON registros_dirigentes(coordinador_id);
CREATE INDEX idx_registros_regidor ON registros_dirigentes(regidor_id);
CREATE INDEX idx_registros_duplicado ON registros_dirigentes(es_duplicado);

-- 6. CALL CENTER (VERIFICACIÓN ANTI-LISTAS FANTASMAS)
CREATE TABLE auditoria_call_center (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  votante_id UUID NOT NULL REFERENCES votantes(id) ON DELETE CASCADE,
  operador_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  resultado verificacion_estado NOT NULL,
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. CONTEO RÁPIDO (ACTAS DE ESCRUTINIO DÍA D)
CREATE TABLE actas_escrutinio (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  colegio_id UUID REFERENCES colegios_electorales(id) ON DELETE SET NULL,
  codigo_colegio_raw TEXT NOT NULL,
  delegado_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  imagen_path TEXT NOT NULL,
  votos_propios INTEGER NOT NULL DEFAULT 0,
  votos_otros JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_votos INTEGER NOT NULL DEFAULT 0,
  extraido_por_ia BOOLEAN NOT NULL DEFAULT true,
  verificado_por_admin BOOLEAN NOT NULL DEFAULT false,
  notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. MENSAJERÍA MASIVA DÍA D (EVOLUTION API)
CREATE TABLE campanas_mensajeria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL, -- 'apertura_7am' | 'recordatorio_130pm' | 'personalizada'
  plantilla TEXT NOT NULL,
  creado_por UUID REFERENCES profiles(id) ON DELETE SET NULL,
  total_destinatarios INTEGER NOT NULL DEFAULT 0,
  enviados INTEGER NOT NULL DEFAULT 0,
  fallidos INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'creada', -- 'creada' | 'enviando' | 'completada' | 'pausada'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mensajes_enviados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campana_id UUID NOT NULL REFERENCES campanas_mensajeria(id) ON DELETE CASCADE,
  votante_id UUID REFERENCES votantes(id) ON DELETE SET NULL,
  telefono TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  estado mensaje_estado NOT NULL DEFAULT 'pendiente',
  error_detalle TEXT,
  enviado_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- FUNCIONES HELPER DE SEGURIDAD (SECURITY DEFINER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_user_active()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_active FROM profiles WHERE id = auth.uid()), false);
$$;

-- ============================================================================
-- POLÍTICAS ROW LEVEL SECURITY (VISIBILIDAD BLINDADA)
-- ============================================================================

ALTER TABLE zonas ENABLE ROW LEVEL SECURITY;
ALTER TABLE recintos ENABLE ROW LEVEL SECURITY;
ALTER TABLE colegios_electorales ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE votantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE registros_dirigentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria_call_center ENABLE ROW LEVEL SECURITY;
ALTER TABLE actas_escrutinio ENABLE ROW LEVEL SECURITY;
ALTER TABLE campanas_mensajeria ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensajes_enviados ENABLE ROW LEVEL SECURITY;

-- Catálogos: lectura para cualquier usuario activo, escritura solo Alcaldesa
CREATE POLICY "catalog_read_active_zonas" ON zonas FOR SELECT USING (is_user_active());
CREATE POLICY "catalog_write_alcaldesa_zonas" ON zonas FOR ALL USING (get_my_role() = 'alcaldesa');

CREATE POLICY "catalog_read_active_recintos" ON recintos FOR SELECT USING (is_user_active());
CREATE POLICY "catalog_write_alcaldesa_recintos" ON recintos FOR ALL USING (get_my_role() = 'alcaldesa');

CREATE POLICY "catalog_read_active_colegios" ON colegios_electorales FOR SELECT USING (is_user_active());
CREATE POLICY "catalog_write_alcaldesa_colegios" ON colegios_electorales FOR ALL USING (get_my_role() = 'alcaldesa');

-- Profiles: visibilidad estrictamente hacia abajo
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT USING (id = auth.uid() AND is_active = true);
CREATE POLICY "profiles_select_alcaldesa" ON profiles FOR SELECT USING (get_my_role() = 'alcaldesa');
CREATE POLICY "profiles_select_regidor" ON profiles FOR SELECT USING (
  get_my_role() = 'regidor' AND regidor_id = auth.uid()
);
CREATE POLICY "profiles_select_coordinador" ON profiles FOR SELECT USING (
  get_my_role() = 'coordinador' AND parent_id = auth.uid()
);
CREATE POLICY "profiles_all_alcaldesa" ON profiles FOR ALL USING (get_my_role() = 'alcaldesa');

-- Registros de Dirigentes: cada nivel ve únicamente su rama
CREATE POLICY "registros_alcaldesa" ON registros_dirigentes FOR ALL USING (get_my_role() = 'alcaldesa');
CREATE POLICY "registros_regidor" ON registros_dirigentes FOR SELECT USING (
  get_my_role() = 'regidor' AND regidor_id = auth.uid()
);
CREATE POLICY "registros_coordinador" ON registros_dirigentes FOR SELECT USING (
  get_my_role() = 'coordinador' AND coordinador_id = auth.uid()
);
CREATE POLICY "registros_dirigente_select" ON registros_dirigentes FOR SELECT USING (
  get_my_role() = 'dirigente' AND dirigente_id = auth.uid()
);

-- Votantes: visibilidad condicionada por rama o rol operativo
CREATE POLICY "votantes_alcaldesa" ON votantes FOR ALL USING (get_my_role() = 'alcaldesa');

CREATE POLICY "votantes_regidor" ON votantes FOR SELECT USING (
  get_my_role() = 'regidor' AND EXISTS (
    SELECT 1 FROM registros_dirigentes rd
    WHERE rd.votante_id = votantes.id AND rd.regidor_id = auth.uid()
  )
);

CREATE POLICY "votantes_coordinador" ON votantes FOR SELECT USING (
  get_my_role() = 'coordinador' AND EXISTS (
    SELECT 1 FROM registros_dirigentes rd
    WHERE rd.votante_id = votantes.id AND rd.coordinador_id = auth.uid()
  )
);

CREATE POLICY "votantes_dirigente_select" ON votantes FOR SELECT USING (
  get_my_role() = 'dirigente' AND EXISTS (
    SELECT 1 FROM registros_dirigentes rd
    WHERE rd.votante_id = votantes.id AND rd.dirigente_id = auth.uid()
  )
);

CREATE POLICY "votantes_dirigente_update_voto" ON votantes FOR UPDATE USING (
  get_my_role() = 'dirigente' AND EXISTS (
    SELECT 1 FROM registros_dirigentes rd
    WHERE rd.votante_id = votantes.id AND rd.dirigente_id = auth.uid()
  )
);

CREATE POLICY "votantes_call_center_select" ON votantes FOR SELECT USING (get_my_role() = 'call_center');
CREATE POLICY "votantes_call_center_update" ON votantes FOR UPDATE USING (get_my_role() = 'call_center');

CREATE POLICY "votantes_chofer_select" ON votantes FOR SELECT USING (
  get_my_role() = 'chofer' AND necesita_transporte = true AND (
    chofer_asignado_id = auth.uid() OR chofer_asignado_id IS NULL
  )
);
CREATE POLICY "votantes_chofer_update" ON votantes FOR UPDATE USING (
  get_my_role() = 'chofer' AND necesita_transporte = true AND (
    chofer_asignado_id = auth.uid() OR chofer_asignado_id IS NULL
  )
);

-- Call Center Auditoría
CREATE POLICY "auditoria_alcaldesa" ON auditoria_call_center FOR ALL USING (get_my_role() = 'alcaldesa');
CREATE POLICY "auditoria_call_center_insert" ON auditoria_call_center FOR INSERT WITH CHECK (
  get_my_role() = 'call_center' AND operador_id = auth.uid()
);
CREATE POLICY "auditoria_call_center_select" ON auditoria_call_center FOR SELECT USING (
  get_my_role() = 'call_center' AND operador_id = auth.uid()
);

-- Actas de Escrutinio
CREATE POLICY "actas_alcaldesa" ON actas_escrutinio FOR ALL USING (get_my_role() = 'alcaldesa');
CREATE POLICY "actas_delegado_insert" ON actas_escrutinio FOR INSERT WITH CHECK (
  get_my_role() = 'delegado' AND delegado_id = auth.uid()
);
CREATE POLICY "actas_delegado_select" ON actas_escrutinio FOR SELECT USING (
  get_my_role() = 'delegado' AND delegado_id = auth.uid()
);

-- Mensajería Masiva (solo Alcaldesa)
CREATE POLICY "campanas_alcaldesa" ON campanas_mensajeria FOR ALL USING (get_my_role() = 'alcaldesa');
CREATE POLICY "mensajes_alcaldesa" ON mensajes_enviados FOR ALL USING (get_my_role() = 'alcaldesa');

-- ============================================================================
-- RPC: REGISTRO DE VOTANTE CON CONTROL DE DUPLICADOS SIN FUGA DE DATOS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.registrar_votante_seguro(
  p_cedula TEXT,
  p_nombre_completo TEXT,
  p_whatsapp TEXT DEFAULT NULL,
  p_codigo_colegio TEXT DEFAULT NULL,
  p_nombre_recinto TEXT DEFAULT NULL,
  p_necesita_transporte BOOLEAN DEFAULT false,
  p_direccion_recogida TEXT DEFAULT NULL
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

  -- Normalizar cédula (solo dígitos, luego formato 000-0000000-0 si tiene 11 dígitos)
  v_cedula_norm := regexp_replace(trim(p_cedula), '[^0-9]', '', 'g');
  IF length(v_cedula_norm) = 11 THEN
    v_cedula_norm := substr(v_cedula_norm, 1, 3) || '-' || substr(v_cedula_norm, 4, 7) || '-' || substr(v_cedula_norm, 11, 1);
  ELSE
    v_cedula_norm := trim(p_cedula);
  END IF;

  -- Buscar colegio si existe en catálogo
  IF p_codigo_colegio IS NOT NULL AND trim(p_codigo_colegio) <> '' THEN
    SELECT id, recinto_id INTO v_colegio_id, v_recinto_id
    FROM colegios_electorales
    WHERE codigo_colegio = trim(p_codigo_colegio)
    LIMIT 1;
  END IF;

  -- Verificar si el votante ya existe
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
    -- Actualizar transporte o whatsapp si faltaban, sin sobrescribir datos validados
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

  -- Registrar relación con el dirigente (evitando error si el mismo dirigente lo escanea dos veces)
  INSERT INTO registros_dirigentes (
    votante_id, dirigente_id, coordinador_id, regidor_id, es_duplicado
  ) VALUES (
    v_votante_id,
    v_user.id,
    CASE WHEN v_user.role = 'dirigente' THEN v_user.parent_id ELSE NULL END,
    v_user.regidor_id,
    v_es_duplicado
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
