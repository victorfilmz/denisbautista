import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { CreateSubordinateForm } from '@/components/CreateSubordinateForm';

export default async function CoordinadorPage() {
  const { profile } = await requireAuth(['coordinador']);
  const supabase = await createClient();

  // RLS limita a dirigentes cuyo parent_id = auth.uid()
  const [{ data: dirigentes }, { data: registros }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, phone, meta_votantes, is_active')
      .eq('role', 'dirigente'),
    supabase.from('registros_dirigentes').select('dirigente_id, es_duplicado'),
  ]);

  const countMap = new Map<string, number>();
  for (const r of registros ?? []) {
    if (!r.es_duplicado) {
      countMap.set(r.dirigente_id, (countMap.get(r.dirigente_id) ?? 0) + 1);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h1 className="text-lg font-bold mb-1">Progreso de tus Dirigentes</h1>
          <p className="text-xs text-slate-400 mb-4">
            Solo ves a tus dirigentes asignados y el cumplimiento de sus metas.
          </p>
          <div className="space-y-3">
            {(dirigentes ?? []).map((d) => {
              const count = countMap.get(d.id) ?? 0;
              const meta = d.meta_votantes || 25;
              const pct = Math.min(100, Math.round((count / meta) * 100));
              return (
                <div
                  key={d.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{d.full_name}</span>
                    <span className="font-mono text-emerald-400">
                      {count} de {meta} votantes ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {(!dirigentes || dirigentes.length === 0) && (
              <p className="text-sm text-slate-500 py-4">Aún no tienes dirigentes asignados.</p>
            )}
          </div>
        </div>
        <CreateSubordinateForm
          allowedRoles={[{ value: 'dirigente', label: 'Dirigente / Multiplicador' }]}
        />
      </main>
    </div>
  );
}
