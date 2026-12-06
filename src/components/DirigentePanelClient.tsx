'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Circle, Car, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { CedulaScannerForm } from '@/components/CedulaScannerForm';

interface VotanteRow {
  id: string;
  nombre_completo: string;
  cedula: string;
  codigo_colegio_raw: string | null;
  nombre_recinto_raw: string | null;
  necesita_transporte: boolean;
  ya_voto: boolean;
  es_duplicado: boolean;
}

export function DirigentePanelClient({
  initialVotantes,
  meta,
}: {
  initialVotantes: VotanteRow[];
  meta: number;
}) {
  const router = useRouter();
  const [votantes, setVotantes] = useState(initialVotantes);
  const [query, setQuery] = useState('');

  const filtered = votantes.filter((v) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return v.nombre_completo.toLowerCase().includes(q) || v.cedula.toLowerCase().includes(q);
  });

  async function toggleYaVoto(v: VotanteRow) {
    const next = !v.ya_voto;
    setVotantes((prev) => prev.map((x) => (x.id === v.id ? { ...x, ya_voto: next } : x)));
    const supabase = createClient();
    await supabase
      .from('votantes')
      .update({ ya_voto: next, hora_voto: next ? new Date().toISOString() : null })
      .eq('id', v.id);
  }

  const unicos = votantes.filter((v) => !v.es_duplicado).length;
  const pct = Math.min(100, Math.round((unicos / Math.max(1, meta)) * 100));

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-slate-400">Tu Meta Personal</span>
          <span className="font-mono font-bold text-emerald-400">
            {unicos} / {meta} ({pct}%)
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <CedulaScannerForm onRegistered={() => router.refresh()} />

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-base font-bold">Tus Votantes Registrados ({votantes.length})</h3>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar nombre o cédula..."
              className="w-full sm:w-56 rounded-xl bg-slate-950 border border-slate-700 pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>
        <div className="divide-y divide-slate-800">
          {filtered.map((v) => (
            <div key={v.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{v.nombre_completo}</p>
                <p className="text-xs text-slate-400 font-mono">
                  {v.cedula} · Colegio {v.codigo_colegio_raw || 'N/A'}
                </p>
                {v.necesita_transporte && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 mt-0.5">
                    <Car className="h-3 w-3" /> Requiere transporte
                  </span>
                )}
              </div>
              <button
                onClick={() => toggleYaVoto(v)}
                className={`shrink-0 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl font-semibold border ${
                  v.ya_voto
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-emerald-500'
                }`}
              >
                {v.ya_voto ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Ya votó
                  </>
                ) : (
                  <>
                    <Circle className="h-4 w-4" /> Marcar voto
                  </>
                )}
              </button>
            </div>
          ))}
          {votantes.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">
              Escanea tu primera cédula arriba para comenzar.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
