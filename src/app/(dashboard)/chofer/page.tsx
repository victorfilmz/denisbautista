import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { ChoferClient } from '@/components/ChoferClient';
import type { TransporteEstado } from '@/types/database';

export default async function ChoferPage() {
  const { profile } = await requireAuth(['chofer', 'alcaldesa']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('votantes')
    .select(
      'id, nombre_completo, whatsapp, direccion_recogida, codigo_colegio_raw, nombre_recinto_raw, estado_transporte'
    )
    .eq('necesita_transporte', true)
    .order('created_at', { ascending: true });

  const ruta = (data ?? []).map((v) => ({
    ...v,
    estado_transporte: v.estado_transporte as TransporteEstado,
  }));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-2xl mx-auto p-4 sm:p-6">
        <ChoferClient initialRuta={ruta} />
      </main>
    </div>
  );
}
