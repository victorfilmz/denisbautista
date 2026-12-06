import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';

const actionSchema = z.object({
  solicitudId: z.string().uuid(),
  action: z.enum(['approve', 'reject', 'suspend', 'reactivate']),
});

/**
 * Control exclusivo del Superadministrador:
 * Solo gestiona candidatos clientes (aprobar crea su campaña aislada y acceso Nivel 1).
 */
export async function POST(request: Request) {
  const auth = await getApiAuth(['superadmin']);
  if (!auth) {
    return NextResponse.json({ error: 'Solo el Superadministrador puede ejecutar esto.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
    }

    const { solicitudId, action } = parsed.data;
    const admin = createAdminClient();

    const { data: sol, error: solErr } = await admin
      .from('solicitudes_candidatos')
      .select('*')
      .eq('id', solicitudId)
      .single();

    if (solErr || !sol) {
      return NextResponse.json({ error: 'Solicitud no encontrada.' }, { status: 404 });
    }

    if (action === 'reject') {
      await admin.from('solicitudes_candidatos').update({ estado: 'rechazado' }).eq('id', sol.id);
      return NextResponse.json({ ok: true, message: `Solicitud de ${sol.nombre_completo} rechazada.` });
    }

    if (action === 'suspend' || action === 'reactivate') {
      const isActive = action === 'reactivate';
      if (sol.profile_id) {
        await admin
          .from('profiles')
          .update({ is_active: isActive, active_session_id: isActive ? undefined : null })
          .eq('id', sol.profile_id);
        await admin.auth.admin.updateUserById(sol.profile_id, {
          ban_duration: isActive ? 'none' : '876000h',
        });
      }
      await admin
        .from('solicitudes_candidatos')
        .update({ estado: isActive ? 'aprobado' : 'suspendido' })
        .eq('id', sol.id);
      return NextResponse.json({
        ok: true,
        message: isActive
          ? `Campaña de ${sol.nombre_completo} reactivada.`
          : `Campaña de ${sol.nombre_completo} suspendida.`,
      });
    }

    // APPROVE: Crear campaña aislada + usuario Auth + profile Nivel 1 ('alcaldesa' dueño de su campaña)
    const cedDigits = String(sol.cedula).replace(/\D/g, '');
    const email = sol.email || `${cedDigits}@campana.local`;
    const initialPin = String(crypto.randomInt(100000, 999999));
    const initialPass = `Campana#${initialPin}!`;
    const campanaId = crypto.randomUUID();

    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email,
      password: initialPass,
      email_confirm: true,
    });

    if (authErr || !created.user) {
      return NextResponse.json(
        { error: authErr?.message ?? 'No se pudo crear la cuenta del candidato.' },
        { status: 400 }
      );
    }

    const pinHash = await bcrypt.hash(initialPin, 10);
    const { error: profErr } = await admin.from('profiles').insert({
      id: created.user.id,
      role: 'alcaldesa', // Dueño de su propia campaña (puede crear coordinadores, dirigentes y equipo)
      full_name: sol.nombre_completo,
      cedula: sol.cedula,
      phone: sol.telefono,
      email,
      campana_id: campanaId,
      meta_votantes: sol.cargo === 'regidor' ? 1000 : 10000,
      pin_hash: pinHash,
      is_active: true,
    });

    if (profErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: profErr.message }, { status: 400 });
    }

    await admin
      .from('solicitudes_candidatos')
      .update({ estado: 'aprobado', profile_id: created.user.id })
      .eq('id', sol.id);

    const origin = new URL(request.url).origin;
    const phoneDigits = String(sol.telefono || '').replace(/\D/g, '');
    const waPhone = phoneDigits.length === 10 ? `1${phoneDigits}` : phoneDigits;
    const waText = encodeURIComponent(
      `¡Felicidades ${sol.nombre_completo}! Tu plataforma electoral (${sol.cargo.toUpperCase()} · ${sol.demarcacion}) fue APROBADA.\n\nAcceso: ${origin}/login\nCédula: ${sol.cedula}\nPIN: ${initialPin}\n\nYa puedes crear a tus Coordinadores y Dirigentes.`
    );

    return NextResponse.json({
      ok: true,
      message: `Candidato ${sol.nombre_completo} aprobado (Cédula: ${sol.cedula} · PIN: ${initialPin}).`,
      whatsappUrl: `https://wa.me/${waPhone}?text=${waText}`,
    });
  } catch (err) {
    console.error('Error en superadmin/approve:', err);
    return NextResponse.json({ error: 'Error interno al procesar solicitud.' }, { status: 500 });
  }
}
