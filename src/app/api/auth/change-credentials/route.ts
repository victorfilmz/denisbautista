import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';

const changeCredsSchema = z.object({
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

    const { newPassword, newPin } = parsed.data;
    if (!newPassword && !newPin) {
      return NextResponse.json(
        { error: 'Ingresa una nueva contraseña o un nuevo PIN.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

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

    return NextResponse.json({
      ok: true,
      message: 'Tus credenciales fueron actualizadas correctamente.',
    });
  } catch (err) {
    console.error('Error cambiando credenciales:', err);
    return NextResponse.json({ error: 'Error interno al actualizar credenciales.' }, { status: 500 });
  }
}
