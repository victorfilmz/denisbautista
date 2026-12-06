import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types/database';

export const DEVICE_SESSION_COOKIE = 'electoral_device_session';

export interface AuthContext {
  userId: string;
  profile: Profile;
}

/**
 * Verifica que el usuario esté autenticado, activo (Kill Switch)
 * y que su sesión única por dispositivo sea válida.
 */
export async function requireAuth(allowedRoles?: UserRole[]): Promise<AuthContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect('/login?reason=blocked');
  }

  // Validación de sesión única por dispositivo
  if (profile.active_session_id) {
    const cookieStore = await cookies();
    const deviceSession = cookieStore.get(DEVICE_SESSION_COOKIE)?.value;
    if (deviceSession && deviceSession !== profile.active_session_id) {
      await supabase.auth.signOut();
      redirect('/login?reason=session_replaced');
    }
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    redirect('/login?reason=forbidden');
  }

  return { userId: user.id, profile };
}

/**
 * Variante para Route Handlers (devuelve null en lugar de redirect).
 */
export async function getApiAuth(allowedRoles?: UserRole[]): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>();

  if (!profile || !profile.is_active) return null;

  if (profile.active_session_id) {
    const cookieStore = await cookies();
    const deviceSession = cookieStore.get(DEVICE_SESSION_COOKIE)?.value;
    if (deviceSession && deviceSession !== profile.active_session_id) {
      return null;
    }
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return null;
  }

  return { userId: user.id, profile };
}
