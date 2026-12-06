import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { AlcaldesaDashboardClient } from '@/components/AlcaldesaDashboardClient';
import { AlcaldesaManagementPanel } from '@/components/AlcaldesaManagementPanel';
import { AlcaldesaAiCommander } from '@/components/AlcaldesaAiCommander';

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
      .select('dirigente_id, regidor_id, es_duplicado, votante_id, lat, lng, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, full_name, role, meta_votantes, is_active, regidor_id')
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

  const regidoresList = (perfiles ?? []).filter((p) => p.role === 'regidor');
  const estructuraRegidores = regidoresList.map((reg) => {
    const equipoRama = (perfiles ?? []).filter(
      (p) => p.id !== reg.id && p.regidor_id === reg.id
    );
    const votosRama = listaRegistros.filter(
      (r) => !r.es_duplicado && (r.regidor_id === reg.id || r.dirigente_id === reg.id)
    ).length;
    return {
      id: reg.id,
      full_name: reg.full_name,
      meta: reg.meta_votantes ?? 250,
      votosRama,
      totalDirigentes: equipoRama.length,
      dirigentes: equipoRama.map((d) => ({
        id: d.id,
        full_name: d.full_name,
        role: d.role,
        registrados: countByUser.get(d.id) ?? 0,
      })),
    };
  });

  const profileNameMap = new Map((perfiles ?? []).map((p) => [p.id, p.full_name]));
  profileNameMap.set(profile.id, profile.full_name);
  const votanteNameMap = new Map(listaVotantes.map((v) => [v.id, v.nombre_completo]));

  const gpsLogs = listaRegistros
    .filter((r) => typeof r.lat === 'number' && typeof r.lng === 'number')
    .slice(0, 15)
    .map((r) => ({
      dirigente: profileNameMap.get(r.dirigente_id) ?? 'Dirigente',
      votante: votanteNameMap.get(r.votante_id) ?? 'Simpatizante',
      lat: r.lat as number,
      lng: r.lng as number,
      fecha: r.created_at,
    }));

  const mapCenterLat = gpsLogs[0]?.lat ?? 18.4508;
  const mapCenterLng = gpsLogs[0]?.lng ?? -69.6736;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <AlcaldesaAiCommander />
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

        {/* Estructura Jerárquica por Candidato a Regidor */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold">
              Candidatos a Regidores debajo de {profile.full_name} ({estructuraRegidores.length})
            </h2>
            <p className="text-xs text-slate-400">
              Cada candidato con sus dirigentes asignados y el total de simpatizantes reales aportados.
            </p>
          </div>
          {estructuraRegidores.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {estructuraRegidores.map((reg) => {
                const pct = Math.min(100, Math.round((reg.votosRama / Math.max(1, reg.meta)) * 100));
                const profileNameMap = new Map((perfiles ?? []).map((p) => [p.id, p.full_name]));
  profileNameMap.set(profile.id, profile.full_name);
  const votanteNameMap = new Map(listaVotantes.map((v) => [v.id, v.nombre_completo]));

  const gpsLogs = listaRegistros
    .filter((r) => typeof r.lat === 'number' && typeof r.lng === 'number')
    .slice(0, 15)
    .map((r) => ({
      dirigente: profileNameMap.get(r.dirigente_id) ?? 'Dirigente',
      votante: votanteNameMap.get(r.votante_id) ?? 'Simpatizante',
      lat: r.lat as number,
      lng: r.lng as number,
      fecha: r.created_at,
    }));

  const mapCenterLat = gpsLogs[0]?.lat ?? 18.4508;
  const mapCenterLng = gpsLogs[0]?.lng ?? -69.6736;

  return (
                  <div
                    key={reg.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-white">{reg.full_name}</p>
                        <p className="text-xs text-sky-400">
                          {reg.totalDirigentes} dirigente(s) en su equipo
                        </p>
                      </div>
                      <span className="text-sm font-mono font-bold text-emerald-400">
                        {reg.votosRama} / {reg.meta} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0052A5]" style={{ width: `${pct}%` }} />
                    </div>
                    {reg.dirigentes.length > 0 ? (
                      <div className="pt-1 border-t border-slate-800 space-y-1">
                        {reg.dirigentes.map((d) => (
                          <div key={d.id} className="flex items-center justify-between text-xs">
                            <span className="text-slate-300">
                              • {d.full_name}{' '}
                              <span className="text-slate-500 capitalize">({d.role})</span>
                            </span>
                            <span className="font-mono text-emerald-300">
                              {d.registrados} simpatizantes
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Sin dirigentes asignados aún.</p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Crea tu primer Candidato a Regidor abajo en «Crear Equipo» para ver su estructura aquí.
            </p>
          )}
        </section>

        {/* Auditoría GPS de Captura en Campo */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">
                Auditoría GPS de Captura en Campo (Distrito Municipal La Caleta)
              </h2>
              <p className="text-xs text-slate-400">
                Ubicación real donde cada dirigente escaneó la cédula ({gpsLogs.length} registro(s) recientes con GPS).
              </p>
            </div>
            <a
              href={`https://www.google.com/maps?q=${mapCenterLat},${mapCenterLng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs bg-[#0052A5] hover:bg-[#0066CC] text-white px-3 py-1.5 rounded-lg font-semibold"
            >
              Abrir en Google Maps →
            </a>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-800 h-60 bg-slate-950">
            <iframe
              title="Mapa GPS La Caleta"
              className="w-full h-full border-0"
              loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapCenterLng - 0.025}%2C${mapCenterLat - 0.015}%2C${mapCenterLng + 0.025}%2C${mapCenterLat + 0.015}&layer=mapnik&marker=${mapCenterLat}%2C${mapCenterLng}`}
            />
          </div>

          {gpsLogs.length > 0 ? (
            <div className="divide-y divide-slate-800 text-xs">
              {gpsLogs.map((g, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-white">{g.votante}</span>
                    <span className="text-slate-400"> · registrado por {g.dirigente}</span>
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${g.lat},${g.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:underline font-mono shrink-0"
                  >
                    {g.lat.toFixed(4)}, {g.lng.toFixed(4)} ↗
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Aún no hay registros con coordenadas GPS. Al escanear desde un celular con ubicación activa aparecerán aquí automáticamente.
            </p>
          )}
        </section>

        <AlcaldesaManagementPanel
          regidores={regidoresList.map((r) => ({ id: r.id, full_name: r.full_name }))}
        />
      </main>
    </div>
  );
}
