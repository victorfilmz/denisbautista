'use client';

import { useState } from 'react';
import {
  Sparkles,
  Download,
  ShieldOff,
  ShieldCheck,
  Send,
  Loader2,
  AlertTriangle,
  Users,
  CopyCheck,
  Vote,
} from 'lucide-react';

interface ColegioStat {
  colegio: string;
  recinto: string;
  total: number;
  yaVotaron: number;
}

interface RankingRow {
  id: string;
  full_name: string;
  role: string;
  meta: number;
  registrados: number;
  confiabilidad?: number | null;
  is_active: boolean;
}

interface Props {
  fuerzaReal: number;
  duplicados: number;
  yaVotaron: number;
  verificados: number;
  dudosos: number;
  colegios: ColegioStat[];
  ranking: RankingRow[];
  actasResumen: { totalActas: number; votosPropios: number; totalVotos: number };
  exportRows: Array<Record<string, string | number | boolean | null>>;
}

export function AlcaldesaDashboardClient({
  fuerzaReal,
  duplicados,
  yaVotaron,
  verificados,
  dudosos,
  colegios,
  ranking: initialRanking,
  actasResumen,
  exportRows,
}: Props) {
  const [ranking, setRanking] = useState(initialRanking);
  const [aiPoints, setAiPoints] = useState<string[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [msgLoading, setMsgLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleGenerateSummary() {
    setAiLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/ai/executive-summary', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAiPoints(data.puntos);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Error generando resumen IA');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleKillSwitch(user: RankingRow) {
    const action = user.is_active ? 'block' : 'unblock';
    const res = await fetch('/api/admin/kill-switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: user.id, action }),
    });
    if (res.ok) {
      setRanking((prev) =>
        prev.map((r) => (r.id === user.id ? { ...r, is_active: !r.is_active } : r))
      );
      setStatusMsg(
        action === 'block'
          ? `Kill Switch activado para ${user.full_name}. Acceso revocado; sus votantes siguen seguros.`
          : `Acceso restaurado para ${user.full_name}.`
      );
    }
  }

  async function handleDispatchMessages(tipo: 'apertura_7am' | 'recordatorio_130pm') {
    setMsgLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/messaging/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatusMsg(
        `Campaña "${tipo}": ${data.enviados} enviado(s), ${data.fallidos} fallido(s) de ${data.total} destinatario(s).`
      );
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Error enviando mensajes');
    } finally {
      setMsgLoading(false);
    }
  }

  function handleExportCsv() {
    if (!exportRows.length) return;
    const headers = Object.keys(exportRows[0]);
    const csv = [
      headers.join(','),
      ...exportRows.map((row) =>
        headers.map((h) => JSON.stringify(row[h] ?? '')).join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuerza-real-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* KPIs Principales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Fuerza Real (Únicos)</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-bold text-white">{fuerzaReal.toLocaleString()}</p>
          <p className="text-xs text-amber-400 mt-1">
            {duplicados.toLocaleString()} duplicados filtrados
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Call Center (Anti-Fantasma)</span>
            <CopyCheck className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-3xl font-bold text-white">{verificados.toLocaleString()}</p>
          <p className="text-xs text-red-400 mt-1">{dudosos.toLocaleString()} dudosos</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Movilización Día D</span>
            <Vote className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-bold text-white">{yaVotaron.toLocaleString()}</p>
          <p className="text-xs text-slate-400 mt-1">
            {fuerzaReal > 0 ? Math.round((yaVotaron / fuerzaReal) * 100) : 0}% ya votó
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Conteo Rápido (Actas)</span>
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-3xl font-bold text-white">
            {actasResumen.votosPropios.toLocaleString()}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {actasResumen.totalActas} acta(s) · {actasResumen.totalVotos.toLocaleString()} votos
          </p>
        </div>
      </div>

      {/* Acciones Ejecutivas: Resumen IA, Día D WhatsApp, Exportación */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleGenerateSummary}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
        >
          {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Resumen Inteligente (IA)
        </button>

        <button
          onClick={() => handleDispatchMessages('apertura_7am')}
          disabled={msgLoading}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> WhatsApp Apertura 7:00 AM
        </button>

        <button
          onClick={() => handleDispatchMessages('recordatorio_130pm')}
          disabled={msgLoading}
          className="inline-flex items-center gap-2 bg-amber-600 hover:bg-amber-500 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Corte Pendientes 1:30 PM
        </button>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold ml-auto"
        >
          <Download className="h-4 w-4" /> Exportar CSV Maestro
        </button>
      </div>

      {aiPoints && aiPoints.length > 0 && (
        <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Resumen Ejecutivo Diario (3 Puntos Clave)
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-sm text-slate-200">
            {aiPoints.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Mapa por Mesa Electoral */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="text-base font-bold mb-3">Mapa por Mesa Electoral / Recinto</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Colegio</th>
                <th className="py-2 pr-4">Recinto</th>
                <th className="py-2 pr-4">Votos Asegurados</th>
                <th className="py-2 pr-4">Ya Votaron</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {colegios.map((c) => {
                const debil = c.total < 20;
                return (
                  <tr key={`${c.colegio}-${c.recinto}`}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{c.colegio}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{c.recinto}</td>
                    <td className="py-2.5 pr-4 font-bold">{c.total}</td>
                    <td className="py-2.5 pr-4 text-emerald-400">{c.yaVotaron}</td>
                    <td className="py-2.5">
                      {debil ? (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="h-3 w-3" /> Reforzar zona
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          Fuerte
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {colegios.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Aún no hay votantes registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ranking de Rendimiento + Kill Switch */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="text-base font-bold mb-3">
          Ranking de Rendimiento y Control de Acceso (Kill Switch)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4">Nivel</th>
                <th className="py-2 pr-4">Avance / Meta</th>
                <th className="py-2 pr-4">Confiabilidad</th>
                <th className="py-2">Seguridad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {ranking.map((u) => {
                const pct = u.meta > 0 ? Math.min(100, Math.round((u.registrados / u.meta) * 100)) : 0;
                return (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-medium">{u.full_name}</td>
                    <td className="py-2.5 pr-4 capitalize text-slate-400">{u.role}</td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">
                          {u.registrados}/{u.meta} ({pct}%)
                        </span>
                        <div className="w-24 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      {u.confiabilidad !== null && u.confiabilidad !== undefined ? (
                        <span
                          className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-full ${
                            u.confiabilidad >= 80
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : u.confiabilidad >= 50
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-red-500/15 text-red-300'
                          }`}
                        >
                          {u.confiabilidad}%
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Sin auditar</span>
                      )}
                    </td>
                    <td className="py-2.5">
                      <button
                        onClick={() => handleKillSwitch(u)}
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border font-medium ${
                          u.is_active
                            ? 'bg-red-500/10 border-red-500/30 text-red-300 hover:bg-red-500/20'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {u.is_active ? (
                          <>
                            <ShieldOff className="h-3.5 w-3.5" /> Bloquear
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" /> Reactivar
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
