import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, recordAttempt } from '@/lib/rate-limit';
import { DEVICE_SESSION_COOKIE } from '@/lib/auth/session';
import { getDashboardPathForRole, normalizeCedula } from '@/lib/utils';
import type { UserRole } from '@/types/database';

const pinLoginSchema = z.object({
  cedula: z.string().min(6, 'Cédula inválida'),
  pin: z.string().regex(/^\d{6}$/, 'El PIN debe tener exactamente 6 dígitos'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = pinLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const cedula = normalizeCedula(parsed.data.cedula);
        const ip =
          request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
          request.headers.get('cf-connecting-ip') ||
          'unknown';

        if (await checkRateLimit('pin', cedula, ip, 5, 100)) {
          return NextResponse.json(
            { error: 'Demasiados intentos. Espera unos minutos antes de volver a intentar.' },
            { status: 429, headers: { 'Retry-After': '900' } }
          );
        }

        const admin = createAdminClient();

    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, role, full_name, email, pin_hash, is_active')
      .eq('cedula', cedula)
      .single();

    if (error || !profile) {
          await recordAttempt('pin', cedula, ip, false);
          return NextResponse.json({ error: 'Cédula o PIN incorrecto.' }, { status: 401 });
        }

        if (!profile.is_active) {
          await recordAttempt('pin', cedula, ip, false);
          return NextResponse.json(
            { error: 'Tu acceso ha sido desactivado por la coordinación.' },
            { status: 403 }
          );
        }

        if (!profile.pin_hash) {
          await recordAttempt('pin', cedula, ip, false);
          return NextResponse.json(
            { error: 'Esta cuenta requiere inicio de sesión con correo y contraseña (2FA).' },
            { status: 400 }
          );
        }

        const validPin = await bcrypt.compare(parsed.data.pin, profile.pin_hash);
        if (!validPin) {
          await recordAttempt('pin', cedula, ip, false);
          return NextResponse.json({ error: 'Cédula o PIN incorrecto.' }, { status: 401 });
        }

        await recordAttempt('pin', cedula, ip, true);

    // Generar nuevo token de sesión única (expulsa cualquier otro celular)
    const newSessionId = crypto.randomUUID();
    await admin
      .from('profiles')
      .update({ active_session_id: newSessionId, updated_at: new Date().toISOString() })
      .eq('id', profile.id);

    const cedulaDigits = cedula.replace(/\D/g, '');
    const email = profile.email ?? `${cedulaDigits}@campana.local`;
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    if (linkError || !linkData?.properties?.hashed_token) {
      return NextResponse.json(
        { error: 'No se pudo iniciar la sesión segura. Verifica la configuración de Auth.' },
        { status: 500 }
      );
    }

    const cookieStore = await cookies();
    cookieStore.set(DEVICE_SESSION_COOKIE, newSessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({
      token_hash: linkData.properties.hashed_token,
      email,
      redirectTo: getDashboardPathForRole(profile.role as UserRole),
      full_name: profile.full_name,
      role: profile.role,
    });
  } catch (err) {
    console.error('Error en pin-login:', err);
    return NextResponse.json({ error: 'Error interno al autenticar.' }, { status: 500 });
  }
}
