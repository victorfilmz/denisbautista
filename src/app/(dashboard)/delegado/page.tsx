import { requireAuth } from '@/lib/auth/session';
import { DashboardHeader } from '@/components/DashboardHeader';
import { DelegadoActaClient } from '@/components/DelegadoActaClient';

export default async function DelegadoPage() {
  const { profile } = await requireAuth(['delegado', 'alcaldesa']);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <DashboardHeader fullName={profile.full_name} role={profile.role} />
      <main className="max-w-2xl mx-auto p-4 sm:p-6">
        <DelegadoActaClient />
      </main>
    </div>
  );
}
