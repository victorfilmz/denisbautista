-- ============================================================================
-- Migración 009: Endurecimiento de seguridad (RPC, límite de intentos,
-- solicitudes, actas y Storage). Aplicar después de 008.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Eliminar el overload antiguo de 7 argumentos. El de 9 argumentos en 006
--    es el único que debe existir; así no se puede llamar con la versión
--    antigua que omitía GPS/validaciones y tenía lógica de duplicados vieja.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.registrar_votante_seguro(
  text, text, text, text, text, boolean, text
);

-- ----------------------------------------------------------------------------
-- 2) El RPC es SECURITY DEFINER y lo puede llamar cualquier rol autenticado
--    por PostgREST. Esta trigger exige rol permitido y cuenta activa; el
--    service_role (scripts/admin) sigue funcionando.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_registrar_votante_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u profiles%ROWTYPE;
BEGIN
  IF COALESCE(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO u FROM profiles WHERE id = auth.uid() AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no autorizado o desactivado';
  END IF;

  IF u.role NOT IN ('alcaldesa', 'regidor', 'coordinador', 'dirigente') THEN
    RAISE EXCEPTION 'Tu rol no está autorizado para registrar votantes';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assert_registrar_votante_role ON public.registros_dirigentes;
CREATE TRIGGER trg_assert_registrar_votante_role
  BEFORE INSERT ON public.registros_dirigentes
  FOR EACH ROW EXECUTE FUNCTION public.assert_registrar_votante_role();

-- ----------------------------------------------------------------------------
-- 3) Tabla de límite de intentos (PIN y solicitudes). Solo service_role la
--    usa; no se expone al anon/authenticated (sin políticas y RLS activo).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.intentos_auth (
  id BIGSERIAL PRIMARY KEY,
  scope TEXT NOT NULL,
  "key" TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT 'unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_intentos_auth_scope_key
  ON public.intentos_auth (scope, "key", created_at DESC);
CREATE INDEX IF NOT EXISTS idx_intentos_auth_scope_ip
  ON public.intentos_auth (scope, ip, created_at DESC);

ALTER TABLE public.intentos_auth ENABLE ROW LEVEL SECURITY;
-- Sin políticas: anon/authenticated no pueden leer/insertar; service_role sí.

-- ----------------------------------------------------------------------------
-- 4) Solicitudes públicas: normalizar cédula, forzar estado pendiente y
--    prohibir duplicados pendientes. Un INSERT directo de anon no puede
--    marcar una solicitud como aprobada ni asignar perfil.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalizar_solicitud()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_digits TEXT;
BEGIN
  v_digits := regexp_replace(coalesce(NEW.cedula, ''), '[^0-9]', '', 'g');
  IF length(v_digits) = 11 THEN
    NEW.cedula := substr(v_digits, 1, 3) || '-' ||
                  substr(v_digits, 4, 7) || '-' ||
                  substr(v_digits, 11, 1);
  ELSE
    NEW.cedula := trim(coalesce(NEW.cedula, ''));
  END IF;

  NEW.nombre_completo := trim(coalesce(NEW.nombre_completo, ''));
  NEW.demarcacion := trim(coalesce(NEW.demarcacion, ''));
  NEW.estado := 'pendiente';
  NEW.profile_id := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalizar_solicitud ON public.solicitudes_candidatos;
CREATE TRIGGER trg_normalizar_solicitud
  BEFORE INSERT ON public.solicitudes_candidatos
  FOR EACH ROW EXECUTE FUNCTION public.normalizar_solicitud();

-- Deduplicar solicitudes pendientes antes de crear el índice único
-- (conserva el registro más antiguo de cada cédula).
DELETE FROM public.solicitudes_candidatos a
USING public.solicitudes_candidatos b
WHERE a.id > b.id
  AND a.cedula = b.cedula
  AND a.estado = 'pendiente'
  AND b.estado = 'pendiente';

CREATE UNIQUE INDEX IF NOT EXISTS idx_solicitudes_pendiente_cedula
  ON public.solicitudes_candidatos (cedula)
  WHERE estado = 'pendiente';

-- Deduplicar candidatos públicos antes del índice natural.
DELETE FROM public.candidatos_publicos a
USING public.candidatos_publicos b
WHERE a.id > b.id
  AND a.cargo = b.cargo
  AND a.nombre_completo = b.nombre_completo;

CREATE UNIQUE INDEX IF NOT EXISTS idx_candidatos_publicos_natural
  ON public.candidatos_publicos (cargo, nombre_completo);

-- ----------------------------------------------------------------------------
-- 6) Actas: un acta por delegado/colegio (evita doble conteo) y bucket
--    privado con políticas por responsable/rol.
--    (Los totales vienen como jsonb desde el OCR; la validación numérica
--    se hace en la ruta de escaneo, no con un CHECK de columna.)
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS idx_actas_delegado_colegio
  ON public.actas_escrutinio (delegado_id, codigo_colegio_raw)
  WHERE codigo_colegio_raw IS NOT NULL
    AND codigo_colegio_raw <> 'SIN-CODIGO';

INSERT INTO storage.buckets (id, name, public)
VALUES ('actas-escrutinio', 'actas-escrutinio', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "actas_storage_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "actas_storage_select_own_or_admin" ON storage.objects;

CREATE POLICY "actas_storage_insert_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'actas-escrutinio'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "actas_storage_select_own_or_admin"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'actas-escrutinio'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.role IN ('alcaldesa', 'superadmin')
      )
    )
  );