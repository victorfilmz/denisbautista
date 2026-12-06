import crypto from 'crypto';
import { requireAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { DashboardHeader } from '@/components/DashboardHeader';
import { CallCenterClient } from '@/components/CallCenterClient';

export default async function CallCenterPage() {
  const { userId, profile } = await requireAuth(['call_center', 'alcaldesa']);
  const supabase = await createClient();

  const { data: pendientes } = await supabase
    .from('votantes')
    .select('id, nombre_completo, cedula, whatsapp, codigo_colegio_raw, nombre_recinto_raw')
    .eq('estado_verificacion', 'pendiente')
    .limit(200);

  // Muestreo aleatorio del 10% (mínimo 10 si existen)
  const list = [...(pendientes ?? [])];
  for (let i = list.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  const sampleSize = Math.max(Math.min(10, list.length), Math.ceil(list.length * 0.1));
  const sample = list.slice(0, sampleSize);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-2xl mx-auto p-4 sm:p-6">
        <CallCenterClient initialQueue={sample} operadorId={userId} />
      </main>
    </div>
  );
}
