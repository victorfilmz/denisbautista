import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getDashboardPathForRole } from '@/lib/utils';
import type { UserRole } from '@/types/database';

export default async function HomePage() {
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );

  if (!hasSupabase) {
    redirect('/login');
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect('/login');
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.is_active) {
      redirect('/login?reason=blocked');
    }

    redirect(getDashboardPathForRole(profile.role as UserRole));
  } catch (err) {
    // Re-lanzar redirects internos de Next.js
    if (err && typeof err === 'object' && 'digest' in err) {
      throw err;
    }
    redirect('/login');
  }
}
