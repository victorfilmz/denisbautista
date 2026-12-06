import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

const candidatoSchema = z.object({
  cargo: z.enum(['alcaldesa', 'regidor']),
  nombre_completo: z.string().min(2),
  eslogan: z.string().optional().default(''),
  telefono: z.string().optional().default(''),
  whatsapp: z.string().optional().default(''),
  zona: z.string().optional().default(''),
  foto_url: z.string().optional(),
  biografia: z.string().optional().default(''),
  propuestas: z.array(z.string()).default([]),
  orden: z.number().int().default(10),
});

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = candidatoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos de candidato inválidos' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('candidatos_publicos')
      .insert({
        ...parsed.data,
        activo: true,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, candidato: data });
  } catch (err) {
    console.error('Error creando candidato público:', err);
    return NextResponse.json({ error: 'Error interno al guardar candidato.' }, { status: 500 });
  }
}
