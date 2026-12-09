import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { DirigentePanelClient } from '@/components/DirigentePanelClient';

export default async function DirigentePage() {
  const { profile } = await requireAuth(['dirigente']);
  const supabase = await createClient();

  const { data: registros } = await supabase
      .from('registros_dirigentes')
      .select(
        'es_duplicado, votante:votantes(id, nombre_completo, cedula, codigo_colegio_raw, nombre_recinto_raw, necesita_transporte, ya_voto)'
      )
      .eq('dirigente_id', profile.id)
      .order('created_at', { ascending: false });

  const votantes = (registros ?? [])
    .map((r) => {
      const v = Array.isArray(r.votante) ? r.votante[0] : r.votante;
      if (!v) return null;
      return {
        ...v,
        es_duplicado: r.es_duplicado,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-2xl mx-auto p-4 sm:p-6">
        <DirigentePanelClient initialVotantes={votantes} meta={profile.meta_votantes || 25} />
      </main>
    </div>
  );
}
