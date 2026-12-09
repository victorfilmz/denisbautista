import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { scanActaWithGroq } from '@/lib/ai/groq-vision';

const actaSchema = z.object({
  actaImage: z.string().min(20, 'Falta la foto del acta').max(12_000_000, 'La imagen es demasiado grande'),
  codigo_colegio: z.string().optional(),
});

export async function POST(request: Request) {
  const auth = await getApiAuth(['delegado', 'alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = actaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Imagen del acta inválida' }, { status: 400 });
    }

    const extracted = await scanActaWithGroq(parsed.data.actaImage);
        const codigoFinal = parsed.data.codigo_colegio?.trim() || extracted.codigo_colegio || 'SIN-CODIGO';

        if (codigoFinal === 'SIN-CODIGO' && !parsed.data.codigo_colegio?.trim()) {
          return NextResponse.json(
            { error: 'No se pudo leer el código del colegio. Inclúyelo o revisa la foto.' },
            { status: 400 }
          );
        }

    const supabase = await createClient();

    // Guardar foto del acta en Supabase Storage privado como respaldo legal
    const base64Data = parsed.data.actaImage.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const storagePath = `${auth.userId}/${codigoFinal}-${Date.now()}.jpg`;

    await supabase.storage.from('actas-escrutinio').upload(storagePath, buffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

    const { data: acta, error } = await supabase
      .from('actas_escrutinio')
      .insert({
        codigo_colegio_raw: codigoFinal,
        delegado_id: auth.userId,
        imagen_path: storagePath,
        votos_propios: extracted.votos_propios,
        votos_otros: extracted.votos_otros,
        total_votos: extracted.total_votos,
        extraido_por_ia: true,
        notas: extracted.observaciones ?? null,
      })
      .select('*')
      .single();

    if (error) {
          if (error.code === '23505') {
            return NextResponse.json(
              { error: 'Ya existe un acta para este delegado y colegio.' },
              { status: 409 }
            );
          }
          return NextResponse.json({ error: error.message }, { status: 400 });
        }

    return NextResponse.json({ ok: true, acta, extracted });
  } catch (err) {
    console.error('Error escaneando acta:', err);
    return NextResponse.json({ error: 'Error al procesar el acta con IA.' }, { status: 500 });
  }
}
