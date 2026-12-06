import { NextResponse } from 'next/server';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { generateExecutiveSummary } from '@/lib/ai/groq-vision';

export async function POST() {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  try {
    const supabase = await createClient();

    const [{ count: totalUnicos }, { count: totalDuplicados }, { count: verificados }, { count: dudosos }, { data: votantes }] =
      await Promise.all([
        supabase.from('votantes').select('*', { count: 'exact', head: true }),
        supabase
          .from('registros_dirigentes')
          .select('*', { count: 'exact', head: true })
          .eq('es_duplicado', true),
        supabase
          .from('votantes')
          .select('*', { count: 'exact', head: true })
          .eq('estado_verificacion', 'verificado'),
        supabase
          .from('votantes')
          .select('*', { count: 'exact', head: true })
          .eq('estado_verificacion', 'dudoso'),
        supabase.from('votantes').select('codigo_colegio_raw, nombre_recinto_raw, ya_voto'),
      ]);

    const porColegio: Record<string, { recinto: string; total: number }> = {};
    for (const v of votantes ?? []) {
      const key = v.codigo_colegio_raw || 'Sin colegio';
      if (!porColegio[key]) {
        porColegio[key] = { recinto: v.nombre_recinto_raw || 'Sin recinto', total: 0 };
      }
      porColegio[key].total += 1;
    }

    const colegiosOrdenados = Object.entries(porColegio)
      .map(([colegio, info]) => ({ colegio, ...info }))
      .sort((a, b) => a.total - b.total);

    const snapshot = {
      fuerza_real_unicos: totalUnicos ?? 0,
      duplicados_filtrados: totalDuplicados ?? 0,
      verificados_call_center: verificados ?? 0,
      dudosos_call_center: dudosos ?? 0,
      colegios_mas_debiles: colegiosOrdenados.slice(0, 5),
      colegios_mas_fuertes: colegiosOrdenados.slice(-5).reverse(),
    };

    const puntos = await generateExecutiveSummary(snapshot);
    return NextResponse.json({ puntos, snapshot });
  } catch (err) {
    console.error('Error en executive-summary:', err);
    return NextResponse.json(
      { error: 'No se pudo generar el resumen IA. Verifica GROQ_API_KEY.' },
      { status: 500 }
    );
  }
}
