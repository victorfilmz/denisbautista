import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { CreateSubordinateForm } from '@/components/CreateSubordinateForm';
import { CedulaScannerForm } from '@/components/CedulaScannerForm';

export default async function RegidorPage() {
  const { profile } = await requireAuth(['regidor']);
  const supabase = await createClient();

  const [{ data: equipo }, { data: registros }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, role, meta_votantes, is_active')
      .in('role', ['coordinador', 'dirigente']),
    supabase.from('registros_dirigentes').select('dirigente_id, es_duplicado'),
  ]);

  const unicosRama = (registros ?? []).filter((r) => !r.es_duplicado).length;
  const meta = profile.meta_votantes || 500;
  const pct = Math.min(100, Math.round((unicosRama / meta) * 100));

  const countByDirigente = new Map<string, number>();
  for (const r of registros ?? []) {
    if (!r.es_duplicado) {
      countByDirigente.set(r.dirigente_id, (countByDirigente.get(r.dirigente_id) ?? 0) + 1);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-400">Avance de tu Rama (Visibilidad Blindada)</p>
          <div className="flex items-end justify-between mt-1 mb-3">
            <p className="text-3xl font-bold text-white">
              {unicosRama.toLocaleString()}{' '}
              <span className="text-sm font-normal text-slate-400">/ {meta.toLocaleString()}</span>
            </p>
            <span className="text-sm font-mono font-bold text-emerald-400">{pct}%</span>
          </div>
          <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-base font-bold mb-3">Tus Coordinadores y Dirigentes</h2>
          <div className="divide-y divide-slate-800">
            {(equipo ?? []).map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold">{m.full_name}</p>
                  <p className="text-xs text-slate-400 capitalize">{m.role}</p>
                </div>
                <span className="font-mono text-emerald-400">
                  {countByDirigente.get(m.id) ?? 0} / {m.meta_votantes}
                </span>
              </div>
            ))}
            {(!equipo || equipo.length === 0) && (
              <p className="py-6 text-center text-sm text-slate-500">
                Aún no tienes coordinadores o dirigentes en tu rama.
              </p>
            )}
          </div>
        </div>
        <CedulaScannerForm />

        <CreateSubordinateForm
          allowedRoles={[
            { value: 'coordinador', label: 'Coordinador de Zona' },
            { value: 'dirigente', label: 'Dirigente / Multiplicador' },
          ]}
        />
      </main>
    </div>
  );
}
