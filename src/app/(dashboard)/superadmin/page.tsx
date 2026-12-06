import { requireAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { DashboardHeader } from '@/components/DashboardHeader';
import { SuperAdminClient } from '@/components/SuperAdminClient';

export default async function SuperAdminPage() {
  const { profile } = await requireAuth(['superadmin']);
  const admin = createAdminClient();

  const { data: solicitudes } = await admin
    .from('solicitudes_candidatos')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-5xl mx-auto p-4 sm:p-6">
        <SuperAdminClient initialSolicitudes={solicitudes ?? []} />
      </main>
    </div>
  );
}
