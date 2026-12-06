import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { AlcaldesaDashboardClient } from '@/components/AlcaldesaDashboardClient';
import { AlcaldesaManagementPanel } from '@/components/AlcaldesaManagementPanel';

export default async function AlcaldesaPage() {
  const { profile } = await requireAuth(['alcaldesa']);
  const supabase = await createClient();

  const [
    { data: votantes },
    { data: registros },
    { data: perfiles },
    { data: actas },
  ] = await Promise.all([
    supabase
      .from('votantes')
      .select(
        'id, cedula, nombre_completo, whatsapp, codigo_colegio_raw, nombre_recinto_raw, estado_verificacion, ya_voto, necesita_transporte'
      ),
    supabase
      .from('registros_dirigentes')
      .select('dirigente_id, regidor_id, es_duplicado, votante_id'),
    supabase
      .from('profiles')
      .select('id, full_name, role, meta_votantes, is_active')
      .in('role', ['regidor', 'coordinador', 'dirigente']),
    supabase.from('actas_escrutinio').select('votos_propios, total_votos'),
  ]);

  const listaVotantes = votantes ?? [];
  const listaRegistros = registros ?? [];
  const fuerzaReal = listaVotantes.length;
  const duplicados = listaRegistros.filter((r) => r.es_duplicado).length;
  const yaVotaron = listaVotantes.filter((v) => v.ya_voto).length;
  const verificados = listaVotantes.filter((v) => v.estado_verificacion === 'verificado').length;
  const dudosos = listaVotantes.filter((v) => v.estado_verificacion === 'dudoso').length;

  const colegiosMap = new Map<string, { colegio: string; recinto: string; total: number; yaVotaron: number }>();
  for (const v of listaVotantes) {
    const col = v.codigo_colegio_raw || 'Sin colegio';
    const rec = v.nombre_recinto_raw || 'Sin recinto';
    const key = `${col}__${rec}`;
    const cur = colegiosMap.get(key) ?? { colegio: col, recinto: rec, total: 0, yaVotaron: 0 };
    cur.total += 1;
    if (v.ya_voto) cur.yaVotaron += 1;
    colegiosMap.set(key, cur);
  }
  const colegios = Array.from(colegiosMap.values()).sort((a, b) => a.total - b.total);

  const votanteEstado = new Map(listaVotantes.map((v) => [v.id, v.estado_verificacion]));
  const countByUser = new Map<string, number>();
  const verifByUser = new Map<string, { ok: number; bad: number }>();

  for (const r of listaRegistros) {
    if (!r.es_duplicado) {
      countByUser.set(r.dirigente_id, (countByUser.get(r.dirigente_id) ?? 0) + 1);
      if (r.regidor_id) {
        countByUser.set(r.regidor_id, (countByUser.get(r.regidor_id) ?? 0) + 1);
      }
      const st = votanteEstado.get(r.votante_id);
      if (st === 'verificado' || st === 'dudoso') {
        const cur = verifByUser.get(r.dirigente_id) ?? { ok: 0, bad: 0 };
        if (st === 'verificado') cur.ok += 1;
        else cur.bad += 1;
        verifByUser.set(r.dirigente_id, cur);
      }
    }
  }

  const ranking = (perfiles ?? [])
    .map((p) => {
      const stats = verifByUser.get(p.id);
      const totalAud = stats ? stats.ok + stats.bad : 0;
      return {
        id: p.id,
        full_name: p.full_name,
        role: p.role,
        meta: p.meta_votantes ?? 25,
        registrados: countByUser.get(p.id) ?? 0,
        confiabilidad: totalAud > 0 ? Math.round((stats!.ok / totalAud) * 100) : null,
        is_active: p.is_active,
      };
    })
    .sort((a, b) => b.registrados - a.registrados);

  const actasResumen = {
    totalActas: actas?.length ?? 0,
    votosPropios: (actas ?? []).reduce((acc, a) => acc + (a.votos_propios ?? 0), 0),
    totalVotos: (actas ?? []).reduce((acc, a) => acc + (a.total_votos ?? 0), 0),
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <AlcaldesaDashboardClient
          fuerzaReal={fuerzaReal}
          duplicados={duplicados}
          yaVotaron={yaVotaron}
          verificados={verificados}
          dudosos={dudosos}
          colegios={colegios}
          ranking={ranking}
          actasResumen={actasResumen}
          exportRows={listaVotantes}
        />
        <AlcaldesaManagementPanel />
      </main>
    </div>
  );
}
