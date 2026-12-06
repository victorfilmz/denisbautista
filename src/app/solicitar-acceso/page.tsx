'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, ArrowLeft, ShieldCheck } from 'lucide-react';

export default function SolicitarAccesoPage() {
  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [cargo, setCargo] = useState<'alcalde' | 'regidor' | 'diputado' | 'senador'>('alcalde');
  const [demarcacion, setDemarcacion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [partido, setPartido] = useState('PRM');
  const [loading, setLoading] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLoading(false);
      setError('Tu dispositivo no soporta GPS. Es obligatorio activar la ubicación para registrarte.');
      return;
    }

    const coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    if (!coords) {
      setLoading(false);
      setError('Ubicación GPS obligatoria: activa el GPS y presiona "Permitir" en tu navegador para poder registrarte.');
      return;
    }

    try {
      const res = await fetch('/api/solicitudes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_completo: nombre,
          cedula,
          cargo,
          demarcacion,
          telefono,
          email,
          partido,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error al enviar solicitud');
      setDoneMsg(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#003B7A] via-[#041A3B] to-[#020E24] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#08244D]/95 border border-sky-400/25 rounded-3xl p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-white/10 border border-sky-400/30 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold">Solicitar Plataforma Electoral</h1>
              <p className="text-xs text-sky-200">
                Para Alcaldes, Regidores, Diputados y Senadores
              </p>
            </div>
          </div>
          <Link href="/login" className="text-xs text-sky-300 hover:text-white inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Login
          </Link>
        </div>

        {doneMsg ? (
          <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-2xl p-6 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-emerald-100">{doneMsg}</p>
            <Link
              href="/login"
              className="inline-block mt-2 bg-[#0052A5] hover:bg-[#0066CC] px-4 py-2 rounded-xl text-xs font-bold"
            >
              Volver al inicio
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-3 text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-sky-200 mb-1">Nombre completo *</label>
                <input
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Juan Carlos Medina"
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-sky-200 mb-1">Cédula *</label>
                <input
                  required
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="001-1234567-8"
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-sky-200 mb-1">Cargo al que aspira *</label>
                <select
                  value={cargo}
                  onChange={(e) =>
                    setCargo(e.target.value as 'alcalde' | 'regidor' | 'diputado' | 'senador')
                  }
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
                >
                  <option value="alcalde">Alcalde / Director Municipal</option>
                  <option value="regidor">Regidor / Vocal</option>
                  <option value="diputado">Diputado</option>
                  <option value="senador">Senador</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-sky-200 mb-1">Municipio / Provincia *</label>
                <input
                  required
                  value={demarcacion}
                  onChange={(e) => setDemarcacion(e.target.value)}
                  placeholder="Ej. Distrito Municipal La Caleta"
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-sky-200 mb-1">WhatsApp / Teléfono *</label>
                <input
                  required
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="809-555-0000"
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-sky-200 mb-1">Partido</label>
                <input
                  value={partido}
                  onChange={(e) => setPartido(e.target.value)}
                  placeholder="PRM"
                  className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-sky-200 mb-1">Correo electrónico (opcional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="candidato@correo.com"
                className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar Solicitud al Superadministrador
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
