'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, ShieldOff, ShieldCheck, MessageCircle, Loader2 } from 'lucide-react';

interface SolicitudRow {
  id: string;
  nombre_completo: string;
  cedula: string;
  cargo: string;
  demarcacion: string;
  telefono: string;
  partido: string;
  lat?: number | null;
  lng?: number | null;
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido';
  created_at: string;
}

export function SuperAdminClient({ initialSolicitudes }: { initialSolicitudes: SolicitudRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialSolicitudes);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; waUrl?: string } | null>(null);

  async function runAction(
    id: string,
    action: 'approve' | 'reject' | 'suspend' | 'reactivate'
  ) {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await fetch('/api/superadmin/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ solicitudId: id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error');

      const nextEstado =
        action === 'approve' || action === 'reactivate'
          ? 'aprobado'
          : action === 'reject'
            ? 'rechazado'
            : 'suspendido';

      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, estado: nextEstado } : r)));
      setBanner({ text: data.message, waUrl: data.whatsappUrl });
      router.refresh();
    } catch (err) {
      setBanner({ text: err instanceof Error ? err.message : 'Error al procesar' });
    } finally {
      setBusyId(null);
    }
  }

  const pendientes = rows.filter((r) => r.estado === 'pendiente');
  const gestionados = rows.filter((r) => r.estado !== 'pendiente');

  return (
    <div className="space-y-6">
      {banner && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-4 text-sm text-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <span>{banner.text}</span>
          {banner.waUrl && (
            <a
              href={banner.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
            >
              <MessageCircle className="h-4 w-4" /> Enviar Acceso por WhatsApp
            </a>
          )}
        </div>
      )}

      {/* Solicitudes Pendientes */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold">
            Solicitudes de Candidatos Pendientes ({pendientes.length})
          </h2>
          <p className="text-xs text-slate-400">
            Al aprobar, se crea la campaña aislada del candidato para que arme su propio equipo.
          </p>
        </div>

        <div className="space-y-3">
          {pendientes.map((s) => (
            <div
              key={s.id}
              className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="font-bold text-sm text-white">
                  {s.nombre_completo}{' '}
                  <span className="text-xs font-semibold uppercase text-sky-400 ml-1">
                    · {s.cargo} ({s.partido})
                  </span>
                </p>
                <p className="text-xs text-slate-400 font-mono">
                  Cédula: {s.cedula} · Tel: {s.telefono} · {s.demarcacion}
                </p>
                {typeof s.lat === 'number' && typeof s.lng === 'number' && (
                  <a
                    href={`https://www.google.com/maps?q=${s.lat},${s.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] text-sky-400 hover:underline mt-0.5 font-mono"
                  >
                    📍 Ver ubicación GPS de registro ({s.lat.toFixed(4)}, {s.lng.toFixed(4)}) ↗
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  disabled={busyId === s.id}
                  onClick={() => runAction(s.id, 'approve')}
                  className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 px-3 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-50"
                >
                  {busyId === s.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Aprobar
                </button>
                <button
                  disabled={busyId === s.id}
                  onClick={() => runAction(s.id, 'reject')}
                  className="inline-flex items-center gap-1 bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 px-3 py-2 rounded-lg text-xs font-semibold text-red-300"
                >
                  <XCircle className="h-3.5 w-3.5" /> Rechazar
                </button>
              </div>
            </div>
          ))}
          {pendientes.length === 0 && (
            <p className="text-sm text-slate-500 py-4 text-center">
              No hay solicitudes pendientes en este momento.
            </p>
          )}
        </div>
      </section>

      {/* Candidatos Aprobados / Suspendidos */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold">
          Candidatos Clientes Gestionados ({gestionados.length})
        </h2>
        <div className="divide-y divide-slate-800 text-sm">
          {gestionados.map((s) => (
            <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-white">
                  {s.nombre_completo}{' '}
                  <span className="text-xs uppercase text-sky-400">· {s.cargo}</span>
                </p>
                <p className="text-xs text-slate-400">
                  {s.demarcacion} · Estado:{' '}
                  <span className="font-semibold capitalize text-emerald-300">{s.estado}</span>
                </p>
              </div>
              {s.estado === 'aprobado' ? (
                <button
                  disabled={busyId === s.id}
                  onClick={() => runAction(s.id, 'suspend')}
                  className="inline-flex items-center gap-1 text-xs bg-red-500/15 border border-red-500/30 text-red-300 px-3 py-1.5 rounded-lg font-semibold"
                >
                  <ShieldOff className="h-3.5 w-3.5" /> Suspender
                </button>
              ) : s.estado === 'suspendido' ? (
                <button
                  disabled={busyId === s.id}
                  onClick={() => runAction(s.id, 'reactivate')}
                  className="inline-flex items-center gap-1 text-xs bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3 py-1.5 rounded-lg font-semibold"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Reactivar
                </button>
              ) : null}
            </div>
          ))}
          {gestionados.length === 0 && (
            <p className="text-sm text-slate-500 py-4 text-center">
              Aún no hay candidatos aprobados desde solicitudes.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
