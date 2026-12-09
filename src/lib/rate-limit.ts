import { createAdminClient } from './supabase/admin';

const WINDOW_MS = 15 * 60 * 1000;

/**
 * Límite simple de intentos por clave (cedula/email/IP) y por IP, con ventana
 * de 15 minutos. Usa la clave de servicio porque la tabla no expone RLS.
 * Devuelve true cuando se alcanzó el límite.
 */
export async function checkRateLimit(
  scope: string,
  key: string,
  ip: string,
  maxKey: number,
  maxIp: number
): Promise<boolean> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - WINDOW_MS).toISOString();

  const [keyResult, ipResult] = await Promise.all([
    admin
      .from('intentos_auth')
      .select('id', { count: 'exact', head: true })
      .eq('scope', scope)
      .eq('key', key)
      .gte('created_at', since),
    admin
      .from('intentos_auth')
      .select('id', { count: 'exact', head: true })
      .eq('scope', scope)
      .eq('ip', ip)
      .gte('created_at', since),
  ]);

  if (keyResult.error || ipResult.error) {
    console.error('No se pudo verificar el límite de intentos:', keyResult.error ?? ipResult.error);
    return false;
  }

  return (keyResult.count ?? 0) >= maxKey || (ipResult.count ?? 0) >= maxIp;
}

/** Registra un intento fallido o limpia la clave en un éxito. */
export async function recordAttempt(
  scope: string,
  key: string,
  ip: string,
  success: boolean
): Promise<void> {
  const admin = createAdminClient();

  if (success) {
    await admin.from('intentos_auth').delete().eq('scope', scope).eq('key', key);
    return;
  }

  const { error } = await admin.from('intentos_auth').insert({
    scope,
    key,
    ip,
    created_at: new Date().toISOString(),
  });
  if (error) {
    console.error('No se pudo registrar el intento:', error.message);
  }

  // Limpieza diaria de filas viejas para no crecer la tabla.
  await admin
    .from('intentos_auth')
    .delete()
    .lt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
}