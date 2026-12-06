'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';

export function EventoCheckinForm({ eventoId }: { eventoId: string }) {
  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [dirigente, setDirigente] = useState('');
  const [loading, setLoading] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/eventos/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          evento_id: eventoId,
          nombre_completo: nombre,
          cedula,
          telefono,
          dirigente_referencia: dirigente,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error al registrar');
      setDoneMsg(data.message);
      setNombre('');
      setCedula('');
      setTelefono('');
      setDirigente('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión');
    } finally {
      setLoading(false);
    }
  }

  if (doneMsg) {
    return (
      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto" />
        <p className="text-base font-bold text-emerald-200">{doneMsg}</p>
        <div className="pt-2 flex flex-col gap-2">
          <Link
            href="/candidatos"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white"
          >
            Ver Candidatos y Propuestas
          </Link>
          <button
            type="button"
            onClick={() => setDoneMsg(null)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Registrar otra persona
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300">
          {error}
        </div>
      )}
      <div>
        <label className="block text-xs text-slate-400 mb-1">Nombre completo *</label>
        <input
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Juan Pérez"
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1">Cédula *</label>
        <input
          required
          value={cedula}
          onChange={(e) => setCedula(e.target.value)}
          placeholder="001-1234567-8"
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm font-mono"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1">WhatsApp / Teléfono</label>
        <input
          type="tel"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          placeholder="809-555-0000"
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1">¿Quién te invitó? (Dirigente)</label>
        <input
          value={dirigente}
          onChange={(e) => setDirigente(e.target.value)}
          placeholder="Opcional"
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        Confirmar Asistencia
      </button>
    </form>
  );
}
