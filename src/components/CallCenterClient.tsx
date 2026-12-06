'use client';

import { useState } from 'react';
import { Phone, CheckCircle2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface CallVotante {
  id: string;
  nombre_completo: string;
  cedula: string;
  whatsapp: string | null;
  codigo_colegio_raw: string | null;
  nombre_recinto_raw: string | null;
}

export function CallCenterClient({
  initialQueue,
  operadorId,
}: {
  initialQueue: CallVotante[];
  operadorId: string;
}) {
  const [queue, setQueue] = useState(initialQueue);
  const [notes, setNotes] = useState('');

  async function markResult(votanteId: string, resultado: 'verificado' | 'dudoso') {
    const supabase = createClient();
    await supabase
      .from('votantes')
      .update({ estado_verificacion: resultado, updated_at: new Date().toISOString() })
      .eq('id', votanteId);

    await supabase.from('auditoria_call_center').insert({
      votante_id: votanteId,
      operador_id: operadorId,
      resultado,
      notas: notes || null,
    });

    setNotes('');
    setQueue((prev) => prev.filter((v) => v.id !== votanteId));
  }

  const current = queue[0];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">Verificación Anti-«Listas Fantasmas»</h1>
          <p className="text-xs text-slate-400">Muestra aleatoria del 10% de registros pendientes</p>
        </div>
        <span className="text-xs font-mono bg-slate-800 px-3 py-1 rounded-full">
          {queue.length} en cola
        </span>
      </div>

      {current ? (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <p className="text-xl font-bold">{current.nombre_completo}</p>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Cédula: {current.cedula} · Colegio {current.codigo_colegio_raw || 'N/A'} (
              {current.nombre_recinto_raw || 'Sin recinto'})
            </p>
          </div>

          {current.whatsapp && (
            <a
              href={`tel:${current.whatsapp}`}
              className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-500 px-4 py-2.5 rounded-xl text-sm font-semibold"
            >
              <Phone className="h-4 w-4" /> Llamar: {current.whatsapp}
            </a>
          )}

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas de la llamada (opcional)..."
            className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => markResult(current.id, 'verificado')}
              className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" /> Verificado
            </button>
            <button
              onClick={() => markResult(current.id, 'dudoso')}
              className="py-3 rounded-xl bg-red-600 hover:bg-red-500 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <XCircle className="h-4 w-4" /> Dudoso
            </button>
          </div>
        </div>
      ) : (
        <p className="text-center text-sm text-slate-400 py-8">
          ¡Excelente! No hay más registros pendientes en esta muestra del 10%.
        </p>
      )}
    </div>
  );
}
