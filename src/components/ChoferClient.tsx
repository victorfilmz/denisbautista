'use client';

import { useState } from 'react';
import { Car, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { TransporteEstado } from '@/types/database';

interface RutaVotante {
  id: string;
  nombre_completo: string;
  whatsapp: string | null;
  direccion_recogida: string | null;
  codigo_colegio_raw: string | null;
  nombre_recinto_raw: string | null;
  estado_transporte: TransporteEstado;
}

export function ChoferClient({ initialRuta }: { initialRuta: RutaVotante[] }) {
  const [ruta, setRuta] = useState(initialRuta);

  async function updateEstado(id: string, estado: TransporteEstado) {
    setRuta((prev) => prev.map((v) => (v.id === id ? { ...v, estado_transporte: estado } : v)));
    const supabase = createClient();
    await supabase
      .from('votantes')
      .update({ estado_transporte: estado, updated_at: new Date().toISOString() })
      .eq('id', id);
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
      <div>
        <h1 className="text-lg font-bold flex items-center gap-2">
          <Car className="h-5 w-5 text-amber-400" /> Ruta de Transporte Día D ({ruta.length})
        </h1>
        <p className="text-xs text-slate-400">
          Actualiza cada traslado como Recogido o En recinto en tiempo real.
        </p>
      </div>

      <div className="space-y-3">
        {ruta.map((v) => (
          <div
            key={v.id}
            className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-sm">{v.nombre_completo}</p>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  {v.direccion_recogida || 'Dirección por confirmar'}
                </p>
                {v.direccion_recogida && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.direccion_recogida}, La Caleta, Republica Dominicana`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] text-sky-400 hover:underline mt-0.5 font-medium"
                  >
                    Abrir ruta en Google Maps ↗
                  </a>
                )}
                <p className="text-xs text-slate-500 mt-0.5">
                  Destino: Colegio {v.codigo_colegio_raw || 'N/A'} ·{' '}
                  {v.nombre_recinto_raw || 'Recinto'}
                </p>
              </div>
              {v.whatsapp && (
                <a
                  href={`tel:${v.whatsapp}`}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400"
                >
                  <Phone className="h-4 w-4" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updateEstado(v.id, 'recogido')}
                className={`py-2 rounded-lg text-xs font-semibold border ${
                  v.estado_transporte === 'recogido'
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Recogido
              </button>
              <button
                onClick={() => updateEstado(v.id, 'en_recinto')}
                className={`py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1 ${
                  v.estado_transporte === 'en_recinto'
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> En recinto
              </button>
            </div>
          </div>
        ))}
        {ruta.length === 0 && (
          <p className="text-center text-sm text-slate-500 py-8">
            No hay votantes pendientes de transporte en tu ruta.
          </p>
        )}
      </div>
    </div>
  );
}
