import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { renderDayDMessage, sendWhatsAppMessage } from '@/lib/evolution/client';

const dispatchSchema = z.object({
  tipo: z.enum(['apertura_7am', 'recordatorio_130pm']),
});

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = dispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Tipo de campaña inválido' }, { status: 400 });
    }

    const { tipo } = parsed.data;
    const supabase = await createClient();

    let query = supabase
      .from('votantes')
      .select('id, nombre_completo, whatsapp, codigo_colegio_raw, nombre_recinto_raw')
      .not('whatsapp', 'is', null)
      .neq('whatsapp', '');

    // Corte 1:30 PM: enviar ÚNICAMENTE a quienes faltan por votar
    if (tipo === 'recordatorio_130pm') {
      query = query.eq('ya_voto', false);
    }

    const { data: destinatarios, error } = await query.limit(500);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const lista = destinatarios ?? [];
    const { data: campana } = await supabase
      .from('campanas_mensajeria')
      .insert({
        nombre: tipo === 'apertura_7am' ? 'Apertura 7:00 AM' : 'Corte Pendientes 1:30 PM',
        tipo,
        plantilla: tipo,
        creado_por: auth.userId,
        total_destinatarios: lista.length,
        estado: 'enviando',
      })
      .select('id')
      .single();

    let enviados = 0;
    let fallidos = 0;

    for (const v of lista) {
      const texto = renderDayDMessage(
        tipo,
        v.nombre_completo,
        v.codigo_colegio_raw ?? '',
        v.nombre_recinto_raw ?? ''
      );
      const res = await sendWhatsAppMessage(v.whatsapp!, texto);
      if (res.ok) enviados++;
      else fallidos++;

      if (campana?.id) {
        await supabase.from('mensajes_enviados').insert({
          campana_id: campana.id,
          votante_id: v.id,
          telefono: v.whatsapp!,
          mensaje: texto,
          estado: res.ok ? 'enviado' : 'fallido',
          error_detalle: res.error ?? null,
          enviado_at: res.ok ? new Date().toISOString() : null,
        });
      }
    }

    if (campana?.id) {
      await supabase
        .from('campanas_mensajeria')
        .update({ enviados, fallidos, estado: 'completada' })
        .eq('id', campana.id);
    }

    return NextResponse.json({ ok: true, total: lista.length, enviados, fallidos });
  } catch (err) {
    console.error('Error en messaging dispatch:', err);
    return NextResponse.json({ error: 'Error interno al enviar mensajes.' }, { status: 500 });
  }
}
