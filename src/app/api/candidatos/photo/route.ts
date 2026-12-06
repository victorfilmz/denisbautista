import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';

const photoSchema = z.object({
  foto_url: z.string().min(10, 'Foto inválida').max(1_500_000, 'La imagen es demasiado grande'),
  candidato_id: z.string().uuid().optional(),
});

/**
 * Permite subir/actualizar foto de perfil público EXCLUSIVAMENTE a Candidatos (alcaldesa o regidor).
 */
export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa', 'regidor']);
  if (!auth) {
    return NextResponse.json(
      { error: 'Solo los candidatos (Alcaldesa y Regidores) pueden subir foto.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = photoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Imagen inválida' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    if (parsed.data.candidato_id && auth.profile.role === 'alcaldesa') {
      const { error } = await admin
        .from('candidatos_publicos')
        .update({ foto_url: parsed.data.foto_url })
        .eq('id', parsed.data.candidato_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, message: 'Foto del candidato actualizada.' });
    }

    // Buscar si ya tiene perfil público asociado por profile_id o cargo alcaldesa
    const { data: existing } = await admin
      .from('candidatos_publicos')
      .select('id')
      .eq('profile_id', auth.userId)
      .maybeSingle();

    if (existing?.id) {
      await admin
        .from('candidatos_publicos')
        .update({ foto_url: parsed.data.foto_url })
        .eq('id', existing.id);
    } else if (auth.profile.role === 'alcaldesa') {
      await admin
        .from('candidatos_publicos')
        .update({ foto_url: parsed.data.foto_url, profile_id: auth.userId })
        .eq('cargo', 'alcaldesa');
    } else {
      await admin.from('candidatos_publicos').insert({
        profile_id: auth.userId,
        cargo: 'regidor',
        nombre_completo: auth.profile.full_name,
        telefono: auth.profile.phone,
        whatsapp: auth.profile.phone,
        foto_url: parsed.data.foto_url,
        activo: true,
      });
    }

    return NextResponse.json({ ok: true, message: 'Tu foto de candidato fue actualizada.' });
  } catch (err) {
    console.error('Error guardando foto de candidato:', err);
    return NextResponse.json({ error: 'Error interno al guardar foto.' }, { status: 500 });
  }
}
