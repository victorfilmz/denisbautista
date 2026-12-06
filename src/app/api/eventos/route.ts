import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

const createEventoSchema = z.object({
  titulo: z.string().min(3),
  tipo: z.enum(['juramentacion', 'reunion', 'juventud', 'mujeres']).default('reunion'),
  lugar: z.string().optional().default(''),
  fecha: z.string().optional(),
});

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createEventoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos del evento inválidos' }, { status: 400 });
    }

    const codigoQr = crypto.randomBytes(4).toString('hex').toUpperCase();
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('eventos_campana')
      .insert({
        titulo: parsed.data.titulo.trim(),
        tipo: parsed.data.tipo,
        lugar: parsed.data.lugar.trim() || null,
        fecha: parsed.data.fecha ? new Date(parsed.data.fecha).toISOString() : new Date().toISOString(),
        codigo_qr: codigoQr,
        creado_por: auth.userId,
        activo: true,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, evento: data });
  } catch (err) {
    console.error('Error creando evento:', err);
    return NextResponse.json({ error: 'Error interno al crear evento.' }, { status: 500 });
  }
}
