'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck, HelpCircle, KeyRound, Camera, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getRoleLabel } from '@/lib/utils';
import type { UserRole } from '@/types/database';

const ROLE_HELP: Record<UserRole, string[]> = {
  superadmin: [
    '1. Revisa las solicitudes nuevas de Alcaldes, Regidores, Diputados y Senadores.',
    '2. Pulsa «Aprobar» para crear su campaña aislada y envíales su acceso por WhatsApp.',
    '3. Usa «Suspender» o «Reactivar» para controlar el estado de cada licencia.',
  ],
  alcaldesa: [
    '1. Revisa arriba tu Fuerza Real (votos únicos) y los colegios que necesitan refuerzo.',
    '2. Crea Candidatos a Regidores y Dirigentes en «Crear Equipo» y envíales su acceso por WhatsApp.',
    '3. Usa el botón «Resumen Inteligente (IA)» para ver dónde enfocar esfuerzos cada semana.',
  ],
  regidor: [
    '1. Crea a tus Coordinadores y Dirigentes abajo con su Cédula y PIN de 6 dígitos.',
    '2. Envíales su acceso por WhatsApp para que empiecen a escanear cédulas.',
    '3. También puedes escanear simpatizantes directamente desde tu celular.',
  ],
  coordinador: [
    '1. Agrega a los Dirigentes de tu zona abajo con su Cédula y PIN.',
    '2. Supervisa el avance de cada dirigente contra su meta en tiempo real.',
    '3. Apoya a los dirigentes que vayan rezagados antes del Día D.',
  ],
  dirigente: [
    '1. Toca «Foto Frente» y «Foto Reverso» de la cédula y pulsa «Escanear con Groq Vision».',
    '2. Escribe el WhatsApp, marca si necesita transporte y pulsa «Guardar Votante».',
    '3. El Día D busca al votante en tu lista y toca «Marcar voto» cuando ya haya votado.',
  ],
  call_center: [
    '1. Toca el botón azul «Llamar» para contactar al simpatizante en pantalla.',
    '2. Confirma si apoya el proyecto y sus datos de colegio electoral.',
    '3. Marca «Verificado» o «Dudoso» para pasar automáticamente al siguiente.',
  ],
  chofer: [
    '1. Revisa la dirección y llama al simpatizante si necesitas ubicarlo.',
    '2. Toca «Recogido» cuando suba al vehículo.',
    '3. Toca «En recinto» al dejarlo en su colegio electoral.',
  ],
  delegado: [
    '1. Al cerrar la mesa (5:00 PM), toma una foto clara del Acta de Escrutinio.',
    '2. Pulsa «Enviar Acta al Conteo Rápido» para que la IA lea los números al instante.',
    '3. La foto queda guardada automáticamente como respaldo legal.',
  ],
};

interface Props {
  fullName: string;
  role: UserRole;
}

export function DashboardHeader({ fullName, role }: Props) {
  const router = useRouter();
  const [showHelp, setShowHelp] = useState(false);
  const [showSecurity, setShowSecurity] = useState(false);
  const [newPassword, setNewPassword] = useState('');
    const [newPin, setNewPin] = useState('');
    const [currentPin, setCurrentPin] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [secMsg, setSecMsg] = useState<string | null>(null);
  const isCandidate = role === 'alcaldesa' || role === 'regidor';

  async function handleChangeCreds(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSecMsg(null);
    try {
      const res = await fetch('/api/auth/change-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
                  currentPin: currentPin.trim() || undefined,
                  currentPassword: currentPassword.trim() || undefined,
                  newPassword: newPassword.trim() || undefined,
                  newPin: newPin.trim() || undefined,
                }),
      });
      const data = await res.json();
      setSecMsg(res.ok ? data.message : data.error ?? 'Error al actualizar');
      if (res.ok) {
        setNewPassword('');
        setNewPin('');
      }
    } catch {
      setSecMsg('Error de conexión.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCandidatePhoto(file?: File) {
    if (!file) return;
    setSaving(true);
    setSecMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/candidatos/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ foto_url: dataUrl }),
      });
      const data = await res.json();
      setSecMsg(res.ok ? data.message : data.error ?? 'No se pudo subir la foto');
      if (res.ok) router.refresh();
    } catch {
      setSecMsg('Error al subir la foto.');
    } finally {
      setSaving(false);
    }
  }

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
        <div className="flex items-center gap-2">
          {isCandidate && (
            <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs text-sky-200 hover:text-white bg-white/10 border border-white/20 px-2.5 py-1.5 rounded-lg font-medium">
              <Camera className="h-3.5 w-3.5" /> Mi Foto
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleCandidatePhoto(e.target.files?.[0])}
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              setShowSecurity((v) => !v);
              setShowHelp(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-sky-200 hover:text-white bg-white/10 border border-white/20 px-2.5 py-1.5 rounded-lg font-medium"
          >
            <KeyRound className="h-3.5 w-3.5" /> Clave/PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setShowHelp((v) => !v);
              setShowSecurity(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-sky-200 hover:text-white bg-white/10 border border-white/20 px-2.5 py-1.5 rounded-lg font-medium"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Ayuda
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs text-white hover:bg-white/15 bg-white/10 border border-white/25 px-3 py-1.5 rounded-lg font-medium"
          >
            <LogOut className="h-3.5 w-3.5" /> Salir
          </button>
        </div>
      </div>
      {secMsg && (
        <div className="max-w-6xl mx-auto mt-2 bg-emerald-500/15 border border-emerald-400/40 rounded-xl px-3 py-2 text-xs text-emerald-200">
          {secMsg}
        </div>
      )}
      {showSecurity && (
        <form
          onSubmit={handleChangeCreds}
          className="max-w-6xl mx-auto mt-3 bg-[#041A3B] border border-sky-400/30 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center"
                  >
                    <input
                      type="password"
                      placeholder="Contraseña actual"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="PIN actual"
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                    />
                    <input
                      type="password"
                      placeholder="Nueva contraseña (mín. 8)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Nuevo PIN (6 dígitos)"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
                    />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0052A5] hover:bg-[#0066CC] py-2 px-3 text-xs font-bold text-white flex items-center justify-center gap-1.5"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Guardar Clave / PIN
          </button>
        </form>
      )}
      {showHelp && (
        <div className="max-w-6xl mx-auto mt-3 bg-[#041A3B] border border-sky-400/30 rounded-xl p-3.5 text-xs text-sky-100 space-y-1">
          <p className="font-bold text-sky-300 mb-1">¿Cómo usar esta pantalla? (3 pasos rápidos)</p>
          {ROLE_HELP[role].map((step, i) => (
            <p key={i}>{step}</p>
          ))}
        </div>
      )}
    </header>
  );
}
