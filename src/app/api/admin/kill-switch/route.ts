import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';

const killSwitchSchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(['block', 'unblock']),
  reassignToUserId: z.string().uuid().optional(),
});

/**
 * Botón de Bloqueo Inmediato (Kill Switch):
 * Desactiva acceso al instante, revoca sesión única y mantiene intactos los votantes
 * (con opción de reasignar su red a otro dirigente/coordinador).
 */
export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = killSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
    }

    const { targetUserId, action, reassignToUserId } = parsed.data;
    if (targetUserId === auth.userId) {
      return NextResponse.json({ error: 'No puedes desactivar tu propia cuenta.' }, { status: 400 });
    }

    const admin = createAdminClient();
        const { data: target } = await admin
          .from('profiles')
          .select('id, role')
          .eq('id', targetUserId)
          .maybeSingle();

        if (!target) {
          return NextResponse.json({ error: 'Usuario objetivo no encontrado.' }, { status: 404 });
        }
        if (target.role === 'superadmin') {
          return NextResponse.json(
            { error: 'No se puede desactivar la cuenta de superadministrador desde aquí.' },
            { status: 403 }
          );
        }

        const isActive = action === 'unblock';

    // 1. Actualizar estado en profiles y revocar sesión única
    const { error: updateError } = await admin
      .from('profiles')
      .update({
        is_active: isActive,
        active_session_id: isActive ? undefined : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetUserId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // 2. Si se bloquea, revocar tokens de Supabase Auth inmediatamente
    if (!isActive) {
      await admin.auth.admin.updateUserById(targetUserId, {
        ban_duration: '876000h', // ~100 años hasta desbloqueo manual
      });
    } else {
      await admin.auth.admin.updateUserById(targetUserId, {
        ban_duration: 'none',
      });
    }

    // 3. Reasignación opcional de registros/subordinados sin perder votantes
        let reassigned = false;
        if (!isActive && reassignToUserId) {
          const { data: rows, error: reassignError } = await admin
            .from('registros_dirigentes')
            .update({ dirigente_id: reassignToUserId })
            .eq('dirigente_id', targetUserId)
            .select('id');

          if (reassignError) {
            return NextResponse.json(
              { ok: false, error: reassignError.message, reassigned: false },
              { status: 409 }
            );
          }
          reassigned = (rows?.length ?? 0) > 0;

          const { error: parentError } = await admin
            .from('profiles')
            .update({ parent_id: reassignToUserId })
            .eq('parent_id', targetUserId)
            .select('id');

          if (parentError) {
            return NextResponse.json(
              { ok: false, error: parentError.message, reassigned },
              { status: 409 }
            );
          }
        }

        return NextResponse.json({
          ok: true,
          targetUserId,
          is_active: isActive,
          reassigned,
        });
  } catch (err) {
    console.error('Error en kill-switch:', err);
    return NextResponse.json({ error: 'Error interno al ejecutar Kill Switch.' }, { status: 500 });
  }
}
