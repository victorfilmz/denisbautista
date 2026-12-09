import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeCedula, normalizePhone } from '@/lib/utils';
import type { UserRole } from '@/types/database';

const createUserSchema = z.object({
  full_name: z.string().min(2),
  cedula: z.string().min(6, 'Cédula requerida'),
  role: z.enum(['regidor', 'coordinador', 'dirigente', 'call_center', 'chofer', 'delegado']),
  phone: z.string().optional().default(''),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  pin: z.string().regex(/^\d{6}$/).optional(),
  meta_votantes: z.number().int().min(1).default(25),
  regidor_id: z.string().uuid().optional().nullable(),
});

const ALLOWED_CREATIONS: Record<UserRole, UserRole[]> = {
  superadmin: ['alcaldesa', 'regidor'],
  alcaldesa: ['regidor', 'coordinador', 'dirigente', 'call_center', 'chofer', 'delegado'],
  regidor: ['coordinador', 'dirigente'],
  coordinador: ['dirigente'],
  dirigente: [],
  call_center: [],
  chofer: [],
  delegado: [],
};

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa', 'regidor', 'coordinador']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const data = parsed.data;
        if (!ALLOWED_CREATIONS[auth.profile.role].includes(data.role)) {
          return NextResponse.json(
            { error: 'No tienes permisos para crear este nivel de usuario.' },
            { status: 403 }
          );
        }

        if (!data.password && !data.pin) {
          return NextResponse.json(
            { error: 'Ingresa una contraseña o un PIN para el nuevo usuario.' },
            { status: 400 }
          );
        }

        const generatedPassword = !data.password
          ? crypto.randomBytes(12).toString('base64url')
          : data.password;

    const cedula = normalizeCedula(data.cedula);
        const cedulaDigits = cedula.replace(/\D/g, '');
        const phone = data.phone ? normalizePhone(data.phone) : null;
        const email = data.email ?? `${cedulaDigits}@campana.local`;
        const password = generatedPassword;
        const pinHash = data.pin ? await bcrypt.hash(data.pin, 10) : null;

        const admin = createAdminClient();
        const { data: created, error: authErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        });

        if (authErr || !created.user) {
          return NextResponse.json(
            { error: authErr?.message ?? 'No se pudo crear el usuario en Auth.' },
            { status: 400 }
          );
        }

        const isAlcaldesaLike =
          auth.profile.role === 'alcaldesa' || auth.profile.role === 'superadmin';
        const regidorId =
              data.role === 'regidor'
                ? created.user.id
                : auth.profile.role === 'regidor'
                  ? auth.userId
                  : isAlcaldesaLike
                    ? data.regidor_id ?? auth.profile.regidor_id
                    : auth.profile.regidor_id;

        if ((data.role === 'dirigente' || data.role === 'coordinador') && !regidorId) {
          await admin.auth.admin.deleteUser(created.user.id);
          return NextResponse.json(
            { error: 'Debes indicar un regidor para dirigente o coordinador.' },
            { status: 400 }
          );
        }

    const { error: profileErr } = await admin.from('profiles').insert({
      id: created.user.id,
      role: data.role,
      full_name: data.full_name.trim(),
      cedula,
      phone,
      email,
      parent_id: auth.userId,
      regidor_id: data.role === 'regidor' ? created.user.id : regidorId,
      meta_votantes: data.meta_votantes,
      pin_hash: pinHash,
      is_active: true,
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      id: created.user.id,
      role: data.role,
      ...(generatedPassword !== data.password ? { password: generatedPassword } : {}),
    });
  } catch (err) {
    console.error('Error creando usuario:', err);
    return NextResponse.json({ error: 'Error interno al crear usuario.' }, { status: 500 });
  }
}
