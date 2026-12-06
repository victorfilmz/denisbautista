'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Smartphone, Lock, AlertTriangle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getDashboardPathForRole } from '@/lib/utils';
import type { UserRole } from '@/types/database';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get('reason');

  const [mode, setMode] = useState<'pin' | 'email'>('pin');
  const [cedula, setCedula] = useState('');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reasonMessage =
    reason === 'blocked'
      ? 'Tu acceso fue desactivado por la coordinación.'
      : reason === 'session_replaced'
        ? 'Tu sesión se cerró porque iniciaste sesión en otro celular.'
        : reason === 'forbidden'
          ? 'No tienes permisos para acceder a esa sección.'
          : null;

  async function handlePinLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/pin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Error al iniciar sesión');
        return;
      }

      const supabase = createClient();
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: 'magiclink',
      });
      if (verifyErr) {
        setError('No se pudo verificar la sesión segura.');
        return;
      }
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError('Sin conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();

      if (needsMfa && mfaFactorId) {
        const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
          factorId: mfaFactorId,
        });
        if (chErr) throw chErr;
        const { error: verErr } = await supabase.auth.mfa.verify({
          factorId: mfaFactorId,
          challengeId: challenge.id,
          code: totpCode,
        });
        if (verErr) {
          setError('Código 2FA incorrecto.');
          return;
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) {
          setError('Correo o contraseña incorrectos.');
          return;
        }

        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.find((f) => f.status === 'verified');
        if (totp) {
          setMfaFactorId(totp.id);
          setNeedsMfa(true);
          setLoading(false);
          return;
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', user.id)
        .single();

      if (!profile || !profile.is_active) {
        await supabase.auth.signOut();
        setError('Cuenta desactivada.');
        return;
      }

      router.push(getDashboardPathForRole(profile.role as UserRole));
      router.refresh();
    } catch {
      setError('Error al iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#003B7A] via-[#041A3B] to-[#020E24] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#08244D]/95 border border-sky-400/25 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-14 w-14 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-md shrink-0">
            <img
              src="/prm-logo.png"
              alt="Logo PRM"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              Estructura Electoral PRM
            </h1>
            <p className="text-xs text-sky-300 font-medium">
              Plataforma privada · Organización y Movilización
            </p>
          </div>
        </div>

        {(reasonMessage || error) && (
          <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error ?? reasonMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 p-1 bg-[#041A3B] rounded-xl mb-6 border border-sky-400/20">
          <button
            type="button"
            onClick={() => {
              setMode('pin');
              setError(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition ${
              mode === 'pin'
                ? 'bg-[#0052A5] text-white shadow'
                : 'text-sky-200/70 hover:text-white'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            Cédula + PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setError(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition ${
              mode === 'email'
                ? 'bg-[#0052A5] text-white shadow'
                : 'text-sky-200/70 hover:text-white'
            }`}
          >
            <Lock className="h-4 w-4" />
            Ejecutivo (2FA)
          </button>
        </div>

        {mode === 'pin' ? (
          <form onSubmit={handlePinLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Número de Cédula
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="001-1234567-8"
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                PIN de 6 dígitos
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm tracking-[0.4em] font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] font-bold text-sm text-white flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-blue-950/50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Ingresar (Sesión Única)
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            {!needsMfa ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="alcaldesa@campana.do"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Contraseña
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Código de verificación en 2 pasos (2FA)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm tracking-[0.4em] font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] font-bold text-sm text-white flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-blue-950/50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {needsMfa ? 'Verificar 2FA' : 'Entrar al Panel'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-[11px] text-slate-500">
          Sin registro público · Toda actividad queda auditada por nivel de seguridad.
        </p>
        <div className="mt-4 pt-4 border-t border-slate-800 text-center space-y-2">
          <a
            href="/candidatos"
            className="block text-xs text-sky-300 hover:text-white font-semibold underline underline-offset-4"
          >
            ¿Eres simpatizante? Conoce nuestra boleta PRM y propuestas →
          </a>
          {process.env.NEXT_PUBLIC_ENABLE_DEMO === 'true' && (
            <a
              href="/demo"
              className="inline-block text-xs bg-white/10 hover:bg-white/20 text-white border border-sky-400/30 px-3.5 py-2 rounded-xl font-semibold"
            >
              Probar Simulación Completa (1,500 Votantes · PC y Móvil)
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <LoginForm />
    </Suspense>
  );
}
