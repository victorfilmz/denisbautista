import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { getApiAuth } from '@/lib/auth/session';
import { DEVICE_SESSION_COOKIE } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';

const changeCredsSchema = z.object({
  currentPin: z.string().regex(/^\d{6}$/, 'El PIN actual debe tener 6 dígitos').optional(),
  currentPassword: z.string().min(8).optional(),
  newPassword: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').optional(),
  newPin: z.string().regex(/^\d{6}$/, 'El PIN debe tener exactamente 6 dígitos').optional(),
});

export async function POST(request: Request) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = changeCredsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const { newPassword, newPin, currentPin, currentPassword } = parsed.data;
        if (!newPassword && !newPin) {
          return NextResponse.json(
            { error: 'Ingresa una nueva contraseña o un nuevo PIN.' },
            { status: 400 }
          );
        }
        if (newPin && !currentPin) {
          return NextResponse.json(
            { error: 'Ingresa tu PIN actual para cambiar el PIN.' },
            { status: 400 }
          );
        }
        if (newPassword && !currentPassword) {
          return NextResponse.json(
            { error: 'Ingresa tu contraseña actual para cambiarla.' },
            { status: 400 }
          );
        }

        const admin = createAdminClient();
        const { data: currentProfile } = await admin
          .from('profiles')
          .select('pin_hash, email')
          .eq('id', auth.userId)
          .single();

        if (newPin) {
          if (!currentProfile?.pin_hash) {
            return NextResponse.json(
              { error: 'Esta cuenta no tiene PIN configurado.' },
              { status: 400 }
            );
          }
          const pinOk = await bcrypt.compare(currentPin ?? '', currentProfile.pin_hash);
          if (!pinOk) {
            return NextResponse.json({ error: 'El PIN actual no es correcto.' }, { status: 401 });
          }
        }

        if (newPassword) {
          if (!currentProfile?.email) {
            return NextResponse.json({ error: 'No hay correo asociado a la cuenta.' }, { status: 400 });
          }
          const anon = createSupabaseClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
          );
          const { error: signInError } = await anon.auth.signInWithPassword({
            email: currentProfile.email,
            password: currentPassword ?? '',
          });
          if (signInError) {
            return NextResponse.json(
              { error: 'La contraseña actual no es correcta.' },
              { status: 401 }
            );
          }
        }

    if (newPassword) {
      const { error: pwErr } = await admin.auth.admin.updateUserById(auth.userId, {
        password: newPassword,
      });
      if (pwErr) {
        return NextResponse.json({ error: pwErr.message }, { status: 400 });
      }
    }

    if (newPin) {
      const pinHash = await bcrypt.hash(newPin, 10);
      const { error: pinErr } = await admin
        .from('profiles')
        .update({ pin_hash: pinHash, updated_at: new Date().toISOString() })
        .eq('id', auth.userId);
      if (pinErr) {
        return NextResponse.json({ error: pinErr.message }, { status: 400 });
      }
    }

    const newSessionId = crypto.randomUUID();
        await admin
          .from('profiles')
          .update({ active_session_id: newSessionId, updated_at: new Date().toISOString() })
          .eq('id', auth.userId);

        const cookieStore = await cookies();
        cookieStore.set(DEVICE_SESSION_COOKIE, newSessionId, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
        });

        return NextResponse.json({
          ok: true,
          message: 'Tus credenciales fueron actualizadas correctamente.',
        });
  } catch (err) {
    console.error('Error cambiando credenciales:', err);
    return NextResponse.json({ error: 'Error interno al actualizar credenciales.' }, { status: 500 });
  }
}
