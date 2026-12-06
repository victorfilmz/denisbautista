'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, Car } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Votante } from '@/types/database';

interface Props {
  initialVotantes: Votante[];
}

export function DirigenteVotantesList({ initialVotantes }: Props) {
  const [votantes, setVotantes] = useState(initialVotantes);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function toggleYaVoto(v: Votante) {
    setUpdatingId(v.id);
    const nextVal = !v.ya_voto;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('votantes')
        .update({
          ya_voto: nextVal,
          hora_voto: nextVal ? new Date().toISOString() : null,
        })
        .eq('id', v.id);

      if (!error) {
        setVotantes((prev) =>
          prev.map((item) => (item.id === v.id ? { ...item, ya_voto: nextVal } : item))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">Mis Votantes Registrados ({votantes.length})</h2>
        <span className="text-xs text-emerald-400">
          {votantes.filter((v) => v.ya_voto).length} ya votaron
        </span>
      </div>

      {votantes.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          Todavía no has registrado votantes. Usa el escáner arriba.
        </p>
      ) : (
        <div className="space-y-2">
          {votantes.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{v.nombre_completo}</p>
                <p className="text-xs text-slate-400 font-mono">
                  {v.cedula} · Colegio {v.codigo_colegio_raw || 'N/A'}
                </p>
                {v.necesita_transporte && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 mt-0.5">
                    <Car className="h-3 w-3" /> Transporte ({v.estado_transporte})
                  </span>
                )}
              </div>
              <button
                onClick={() => toggleYaVoto(v)}
                disabled={updatingId === v.id}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  v.ya_voto
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500'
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
        </div>
      )}
    </div>
  );
}
