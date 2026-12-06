import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { normalizeCedula } from '@/lib/utils';

const checkinSchema = z.object({
  evento_id: z.string().uuid(),
  cedula: z.string().min(6),
  nombre_completo: z.string().min(2),
  telefono: z.string().optional().default(''),
  dirigente_referencia: z.string().optional().default(''),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = checkinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Completa tu nombre y cédula.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { error } = await supabase.from('asistencias_eventos').insert({
      evento_id: parsed.data.evento_id,
      cedula: normalizeCedula(parsed.data.cedula),
      nombre_completo: parsed.data.nombre_completo.trim(),
      telefono: parsed.data.telefono.trim() || null,
      dirigente_referencia: parsed.data.dirigente_referencia.trim() || null,
    });

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ ok: true, message: 'Tu asistencia ya estaba registrada.' });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, message: '¡Asistencia confirmada exitosamente!' });
  } catch {
    return NextResponse.json({ error: 'Error al registrar asistencia.' }, { status: 500 });
  }
}
