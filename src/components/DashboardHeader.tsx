'use client';

import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getRoleLabel } from '@/lib/utils';
import type { UserRole } from '@/types/database';

interface Props {
  fullName: string;
  role: UserRole;
}

export function DashboardHeader({ fullName, role }: Props) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 bg-[#003B7A]/95 backdrop-blur border-b-2 border-[#38BDF8]/40 px-4 py-3 shadow-md">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-sm shrink-0">
            <img
              src="/prm-logo.png"
              alt="Logo PRM"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-white">{fullName}</p>
            <p className="text-[11px] text-sky-300 font-semibold flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" /> {getRoleLabel(role)}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-xs text-white hover:bg-white/15 bg-white/10 border border-white/25 px-3 py-1.5 rounded-lg font-medium"
        >
          <LogOut className="h-3.5 w-3.5" /> Salir
        </button>
      </div>
    </header>
  );
}
