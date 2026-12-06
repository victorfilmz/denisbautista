'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Monitor,
  Smartphone,
  Camera,
  Sparkles,
  ShieldOff,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Car,
  Phone,
  MessageCircle,
  AlertTriangle,
  Users,
  Vote,
  FileCheck2,
  Loader2,
  MapPin,
} from 'lucide-react';
import { generateDemo1500, type DemoVotante } from '@/lib/demo/generate-1500';

type DemoTab = 'alcaldesa' | 'dirigente' | 'call_center' | 'chofer' | 'delegado' | 'candidatos';

export default function Demo1500Page() {
  const initialData = useMemo(() => generateDemo1500(), []);

  const [viewport, setViewport] = useState<'pc' | 'mobile'>('pc');
  const [tab, setTab] = useState<DemoTab>('alcaldesa');

  const [votantes, setVotantes] = useState<DemoVotante[]>(initialData.votantes);
  const [duplicados, setDuplicados] = useState(initialData.duplicadosFiltrados);
  const [ranking, setRanking] = useState(initialData.ranking);
  const [actas, setActas] = useState(initialData.actas);
  const [aiPoints, setAiPoints] = useState<string[] | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Estado Escáner de Cámara (Dirigente)
  const [frontFile, setFrontFile] = useState<string | null>(null);
  const [backFile, setBackFile] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [colegio, setColegio] = useState('');
  const [recinto, setRecinto] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [transporte, setTransporte] = useState(false);

  // Estado Acta (Delegado)
  const [actaLoading, setActaLoading] = useState(false);

  const fuerzaReal = votantes.length;
  const yaVotaron = votantes.filter((v) => v.ya_voto).length;
  const verificados = votantes.filter((v) => v.estado_verificacion === 'verificado').length;
  const dudosos = votantes.filter((v) => v.estado_verificacion === 'dudoso').length;
  const callQueue = votantes.filter((v) => v.estado_verificacion === 'pendiente').slice(0, 15);
  const rutaChofer = votantes.filter((v) => v.necesita_transporte).slice(0, 12);
  const misVotantes = votantes.slice(0, 20);

  function handleScanCamera() {
    setScanning(true);
    setStatusBanner(null);
    setTimeout(() => {
      setNombre('María Altagracia Rodríguez');
      setCedula('001-1984523-7');
      setColegio('0142');
      setRecinto('Escuela Primaria Juan Pablo Duarte');
      setFrontFile(null);
      setBackFile(null);
      setScanning(false);
      setStatusBanner('Groq Vision extrajo los datos en 1.8s. Fotos eliminadas de memoria por privacidad.');
    }, 900);
  }

  function handleSaveVotante(e: React.FormEvent) {
    e.preventDefault();
    const exists = votantes.some((v) => v.cedula === cedula.trim());
    if (exists) {
      setDuplicados((d) => d + 1);
      setStatusBanner('Duplicado detectado: esta cédula ya estaba en la campaña. No se contó doble.');
      return;
    }
    const nuevo: DemoVotante = {
      id: `v-${Date.now()}`,
      cedula: cedula.trim(),
      nombre_completo: nombre.trim(),
      whatsapp: whatsapp.trim() || '809-555-9999',
      colegio: colegio.trim() || '0142',
      recinto: recinto.trim() || 'Escuela Primaria Juan Pablo Duarte',
      dirigente: 'Dirigente 1',
      regidor: 'Lic. Roberto Santana',
      necesita_transporte: transporte,
      direccion_recogida: transporte ? 'Calle Duarte #12' : '',
      estado_verificacion: 'pendiente',
      ya_voto: false,
      estado_transporte: transporte ? 'pendiente' : 'no_aplica',
    };
    setVotantes((prev) => [nuevo, ...prev]);
    setNombre('');
    setCedula('');
    setColegio('');
    setRecinto('');
    setWhatsapp('');
    setTransporte(false);
    setStatusBanner(`¡Votante guardado! Fuerza Real actualizada a ${votantes.length + 1} + WhatsApp de bienvenida enviado.`);
  }

  function handleGenerateAI() {
    setAiPoints([
      'Reforzar de inmediato el Colegio 0145 (Escuela Juan Pablo Duarte): solo tiene 12 votos asegurados frente a una meta de 50.',
      'Auditar la rama de Prof. Héctor Valdez (confiabilidad 62% en Call Center) antes de asignar presupuesto de transporte.',
      'Activar el corte WhatsApp de la 1:30 PM para los 500 simpatizantes que aún faltan por votar (67% ya acudió a las urnas).',
    ]);
  }

  function handleUploadActa() {
    setActaLoading(true);
    setTimeout(() => {
      setActas((a) => ({
        totalActas: a.totalActas + 1,
        votosPropios: a.votosPropios + 84,
        totalVotos: a.totalVotos + 132,
      }));
      setActaLoading(false);
      setStatusBanner('Acta del Colegio 0142 leída con IA (+84 votos propios) y guardada como respaldo legal.');
    }, 800);
  }

  return (
    <div className="min-h-screen bg-[#020E24] text-white">
      {/* Barra de Control de Simulación */}
      <div className="sticky top-0 z-40 bg-[#003B7A] border-b-2 border-sky-400/40 px-4 py-3 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center shadow">
              <img src="/prm-logo.png" alt="PRM" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-extrabold">SIMULACIÓN EN VIVO · 1,500 VOTANTES</p>
              <p className="text-[11px] text-sky-200">
                Prueba todos los roles, cámara y vista PC / Móvil
              </p>
            </div>
          </div>

          {/* Selector PC / Móvil */}
          <div className="flex items-center gap-2 bg-[#041A3B] p-1 rounded-xl border border-sky-400/25">
            <button
              onClick={() => setViewport('pc')}
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold ${
                viewport === 'pc' ? 'bg-[#0052A5] text-white' : 'text-sky-200/70'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> Vista PC
            </button>
            <button
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold ${
                viewport === 'mobile' ? 'bg-[#0052A5] text-white' : 'text-sky-200/70'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Vista Móvil
            </button>
            <Link
              href="/login"
              className="text-xs px-2.5 py-1.5 text-sky-300 hover:text-white underline"
            >
              Ir a Login Real
            </Link>
          </div>
        </div>

        {/* Selector de Roles */}
        <div className="max-w-7xl mx-auto flex flex-wrap gap-2 mt-3">
          {(
            [
              ['alcaldesa', '1. Panel Alcaldesa'],
              ['dirigente', '2. Dirigente + Cámara'],
              ['call_center', '3. Call Center 10%'],
              ['chofer', '4. Chofer Día D'],
              ['delegado', '5. Conteo Rápido Actas'],
              ['candidatos', '6. Portal Simpatizantes PRM'],
            ] as Array<[DemoTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                setStatusBanner(null);
              }}
              className={`text-xs px-3 py-1.5 rounded-full font-semibold border transition ${
                tab === key
                  ? 'bg-white text-[#0052A5] border-white shadow'
                  : 'bg-[#041A3B]/80 text-sky-100 border-sky-400/30 hover:bg-[#0052A5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenedor adaptable PC vs Marco Móvil */}
      <div className="p-4 sm:p-6 flex justify-center">
        <div
          className={
            viewport === 'mobile'
              ? 'w-full max-w-[395px] bg-[#041A3B] border-[8px] border-slate-800 rounded-[2.5rem] p-4 shadow-2xl min-h-[760px]'
              : 'w-full max-w-6xl space-y-6'
          }
        >
          {statusBanner && (
            <div className="mb-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusBanner}</span>
            </div>
          )}

          {/* 1. ALCALDESA */}
          {tab === 'alcaldesa' && (
            <div className="space-y-5">
              <div className={`grid gap-3 ${viewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
                <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-4">
                  <p className="text-[11px] text-sky-200 flex items-center justify-between">
                    Fuerza Real <Users className="h-4 w-4 text-sky-400" />
                  </p>
                  <p className="text-2xl font-black mt-1">{fuerzaReal.toLocaleString()}</p>
                  <p className="text-[11px] text-amber-300">{duplicados} duplicados filtrados</p>
                </div>
                <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-4">
                  <p className="text-[11px] text-sky-200">Call Center (10%)</p>
                  <p className="text-2xl font-black mt-1 text-emerald-400">{verificados}</p>
                  <p className="text-[11px] text-red-300">{dudosos} dudosos detectados</p>
                </div>
                <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-4">
                  <p className="text-[11px] text-sky-200 flex items-center justify-between">
                    Ya Votaron <Vote className="h-4 w-4 text-emerald-400" />
                  </p>
                  <p className="text-2xl font-black mt-1">{yaVotaron.toLocaleString()}</p>
                  <p className="text-[11px] text-sky-300">
                    {Math.round((yaVotaron / fuerzaReal) * 100)}% movilizado
                  </p>
                </div>
                <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-4">
                  <p className="text-[11px] text-sky-200">Conteo Rápido</p>
                  <p className="text-2xl font-black mt-1 text-sky-300">
                    {actas.votosPropios.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-sky-200/70">
                    {actas.totalActas} actas · {actas.totalVotos} votos
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleGenerateAI}
                  className="inline-flex items-center gap-1.5 bg-[#0052A5] hover:bg-[#0066CC] px-4 py-2 rounded-xl text-xs font-bold"
                >
                  <Sparkles className="h-4 w-4" /> Generar Resumen IA (3 Puntos)
                </button>
                <button
                  onClick={() =>
                    setStatusBanner(
                      `Evolution API: 1,500 WhatsApps de Apertura 7:00 AM encolados exitosamente.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-xl text-xs font-bold"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp Apertura 7:00 AM
                </button>
              </div>

              {aiPoints && (
                <div className="bg-[#0052A5]/25 border border-sky-400/40 rounded-2xl p-4 space-y-1.5">
                  <p className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" /> Resumen Inteligente Diario
                  </p>
                  <ul className="list-disc list-inside text-xs text-sky-50 space-y-1">
                    {aiPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Mapa por Mesa Electoral */}
              <div className="bg-[#08244D] border border-sky-400/20 rounded-2xl p-4 overflow-x-auto">
                <h3 className="text-sm font-bold mb-2">Mapa por Colegio Electoral (Alertas)</h3>
                <table className="w-full text-xs text-left">
                  <thead className="text-sky-300 border-b border-sky-400/20">
                    <tr>
                      <th className="py-2 pr-3">Colegio</th>
                      <th className="py-2 pr-3">Recinto</th>
                      <th className="py-2 pr-3">Votos</th>
                      <th className="py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-400/10">
                    {initialData.colegios.slice(0, 6).map((c) => (
                      <tr key={c.colegio}>
                        <td className="py-2 pr-3 font-mono font-bold">{c.colegio}</td>
                        <td className="py-2 pr-3 text-sky-100/80">{c.recinto}</td>
                        <td className="py-2 pr-3 font-bold">{c.total}</td>
                        <td className="py-2">
                          {c.total < 20 ? (
                            <span className="inline-flex items-center gap-1 text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="h-3 w-3" /> Reforzar
                            </span>
                          ) : (
                            <span className="text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                              Fuerte
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Ranking + Confiabilidad + Kill Switch */}
              <div className="bg-[#08244D] border border-sky-400/20 rounded-2xl p-4 overflow-x-auto">
                <h3 className="text-sm font-bold mb-2">
                  Ranking de Regidores, Confiabilidad y Kill Switch
                </h3>
                <table className="w-full text-xs text-left">
                  <thead className="text-sky-300 border-b border-sky-400/20">
                    <tr>
                      <th className="py-2 pr-3">Regidor</th>
                      <th className="py-2 pr-3">Avance</th>
                      <th className="py-2 pr-3">Confiabilidad</th>
                      <th className="py-2">Kill Switch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-400/10">
                    {ranking.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-3 font-semibold">{r.full_name}</td>
                        <td className="py-2 pr-3 font-mono">
                          {r.registrados}/{r.meta}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono ${
                              r.confiabilidad >= 80
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {r.confiabilidad}%
                          </span>
                        </td>
                        <td className="py-2">
                          <button
                            onClick={() => {
                              setRanking((prev) =>
                                prev.map((x) =>
                                  x.id === r.id ? { ...x, is_active: !x.is_active } : x
                                )
                              );
                              setStatusBanner(
                                r.is_active
                                  ? `Kill Switch activado para ${r.full_name}. Acceso revocado; sus votantes siguen seguros.`
                                  : `Acceso restaurado para ${r.full_name}.`
                              );
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold ${
                              r.is_active
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {r.is_active ? (
                              <>
                                <ShieldOff className="h-3 w-3" /> Bloquear
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-3 w-3" /> Reactivar
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. DIRIGENTE + ESCÁNER DE CÁMARA */}
          {tab === 'dirigente' && (
            <div className="space-y-4">
              <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-4 space-y-4">
                <h2 className="text-sm font-bold">Escáner de Cédula con Cámara (Prueba Real)</h2>
                <div className="grid grid-cols-2 gap-3">
                  <label className="cursor-pointer border border-dashed border-sky-400/40 rounded-xl p-3 text-center bg-[#041A3B]">
                    <Camera className="h-5 w-5 text-sky-400 mx-auto mb-1" />
                    <span className="text-xs font-semibold">
                      {frontFile ? 'Frente listo ✓' : 'Abrir Cámara (Frente)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => setFrontFile(e.target.files?.[0]?.name ?? 'ok')}
                    />
                  </label>
                  <label className="cursor-pointer border border-dashed border-sky-400/40 rounded-xl p-3 text-center bg-[#041A3B]">
                    <Camera className="h-5 w-5 text-sky-400 mx-auto mb-1" />
                    <span className="text-xs font-semibold">
                      {backFile ? 'Reverso listo ✓' : 'Abrir Cámara (Reverso)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => setBackFile(e.target.files?.[0]?.name ?? 'ok')}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleScanCamera}
                  disabled={scanning}
                  className="w-full py-2.5 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] text-xs font-bold flex items-center justify-center gap-2"
                >
                  {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {scanning ? 'Leyendo cédula con Groq Vision...' : 'Escanear Cédula con IA'}
                </button>

                <form onSubmit={handleSaveVotante} className="space-y-2.5">
                  <input
                    required
                    placeholder="Nombre completo"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Cédula (001-...)"
                      value={cedula}
                      onChange={(e) => setCedula(e.target.value)}
                      className="rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2 text-xs font-mono"
                    />
                    <input
                      placeholder="Colegio (0142)"
                      value={colegio}
                      onChange={(e) => setColegio(e.target.value)}
                      className="rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    placeholder="Recinto"
                    value={recinto}
                    onChange={(e) => setRecinto(e.target.value)}
                    className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="WhatsApp (809-...)"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full rounded-xl bg-[#041A3B] border border-sky-400/25 px-3 py-2 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs text-sky-200">
                    <input
                      type="checkbox"
                      checked={transporte}
                      onChange={(e) => setTransporte(e.target.checked)}
                    />
                    Necesita transporte el Día D
                  </label>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold"
                  >
                    Guardar Votante (+GPS + Bienvenida WhatsApp)
                  </button>
                </form>
              </div>

              <div className="bg-[#08244D] border border-sky-400/20 rounded-2xl p-4">
                <h3 className="text-xs font-bold mb-2">Mis Votantes (Marcado rápido «Ya votó»)</h3>
                <div className="divide-y divide-sky-400/10 max-h-72 overflow-y-auto">
                  {misVotantes.map((v) => (
                    <div key={v.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold">{v.nombre_completo}</p>
                        <p className="text-[11px] text-sky-300/70 font-mono">
                          {v.cedula} · Col. {v.colegio}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setVotantes((prev) =>
                            prev.map((x) => (x.id === v.id ? { ...x, ya_voto: !x.ya_voto } : x))
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          v.ya_voto
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-[#041A3B] text-sky-200 border border-sky-400/30'
                        }`}
                      >
                        {v.ya_voto ? 'Ya votó ✓' : 'Marcar voto'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. CALL CENTER */}
          {tab === 'call_center' && (
            <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold">Call Center Anti-«Listas Fantasmas» (Muestra 10%)</h2>
              {callQueue[0] ? (
                <div className="bg-[#041A3B] rounded-xl p-4 space-y-3 border border-sky-400/20">
                  <p className="text-base font-bold">{callQueue[0].nombre_completo}</p>
                  <p className="text-xs text-sky-300 font-mono">
                    {callQueue[0].cedula} · Colegio {callQueue[0].colegio}
                  </p>
                  <a
                    href={`tel:${callQueue[0].whatsapp}`}
                    className="inline-flex items-center gap-2 bg-[#0052A5] px-4 py-2 rounded-xl text-xs font-bold"
                  >
                    <Phone className="h-3.5 w-3.5" /> Llamar {callQueue[0].whatsapp}
                  </a>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      onClick={() =>
                        setVotantes((prev) =>
                          prev.map((v) =>
                            v.id === callQueue[0].id ? { ...v, estado_verificacion: 'verificado' } : v
                          )
                        )
                      }
                      className="py-2.5 rounded-xl bg-emerald-600 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Verificado
                    </button>
                    <button
                      onClick={() =>
                        setVotantes((prev) =>
                          prev.map((v) =>
                            v.id === callQueue[0].id ? { ...v, estado_verificacion: 'dudoso' } : v
                          )
                        )
                      }
                      className="py-2.5 rounded-xl bg-red-600 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <XCircle className="h-4 w-4" /> Dudoso
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-sky-200">Cola completada.</p>
              )}
            </div>
          )}

          {/* 4. CHOFER DÍA D */}
          {tab === 'chofer' && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Car className="h-4 w-4 text-sky-400" /> Ruta de Transporte Día D ({rutaChofer.length})
              </h2>
              {rutaChofer.map((v) => (
                <div
                  key={v.id}
                  className="bg-[#08244D] border border-sky-400/20 rounded-2xl p-4 space-y-2"
                >
                  <p className="font-bold text-sm">{v.nombre_completo}</p>
                  <p className="text-xs text-sky-200 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" /> {v.direccion_recogida}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() =>
                        setVotantes((prev) =>
                          prev.map((x) => (x.id === v.id ? { ...x, estado_transporte: 'recogido' } : x))
                        )
                      }
                      className={`py-2 rounded-xl text-xs font-bold ${
                        v.estado_transporte === 'recogido'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#041A3B] text-sky-200'
                      }`}
                    >
                      Recogido
                    </button>
                    <button
                      onClick={() =>
                        setVotantes((prev) =>
                          prev.map((x) =>
                            x.id === v.id ? { ...x, estado_transporte: 'en_recinto' } : x
                          )
                        )
                      }
                      className={`py-2 rounded-xl text-xs font-bold ${
                        v.estado_transporte === 'en_recinto'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#041A3B] text-sky-200'
                      }`}
                    >
                      En recinto ✓
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 5. DELEGADO ACTAS */}
          {tab === 'delegado' && (
            <div className="bg-[#08244D] border border-sky-400/25 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-sky-400" /> Conteo Rápido con Foto del Acta (5:00 PM)
              </h2>
              <label className="cursor-pointer border-2 border-dashed border-sky-400/40 rounded-2xl p-6 flex flex-col items-center gap-2 bg-[#041A3B]">
                <Camera className="h-7 w-7 text-sky-400" />
                <span className="text-xs font-semibold">Tomar foto del Acta de Escrutinio</span>
                <input type="file" accept="image/*" capture="environment" className="hidden" />
              </label>
              <button
                onClick={handleUploadActa}
                disabled={actaLoading}
                className="w-full py-3 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] text-xs font-bold flex items-center justify-center gap-2"
              >
                {actaLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Procesar Acta con IA (+84 votos demo)
              </button>
            </div>
          )}

          {/* 6. PORTAL SIMPATIZANTES PRM */}
          {tab === 'candidatos' && (
            <div className="space-y-4">
              {initialData.candidatos.map((c, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-5 space-y-3 border ${
                    c.cargo === 'alcaldesa'
                      ? 'bg-gradient-to-br from-[#0052A5]/80 to-[#08244D] border-sky-300/40'
                      : 'bg-[#08244D] border-sky-400/20'
                  }`}
                >
                  <div>
                    <span className="text-[10px] uppercase font-bold bg-white/15 px-2 py-0.5 rounded-full">
                      {c.cargo === 'alcaldesa' ? 'Candidata a Alcaldesa PRM' : `Regidor · ${c.zona}`}
                    </span>
                    <h3 className="text-base font-extrabold mt-1">{c.nombre}</h3>
                    <p className="text-xs text-sky-200 italic">“{c.eslogan}”</p>
                  </div>
                  <ul className="space-y-1 text-xs text-sky-50">
                    {c.propuestas.map((p, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-sky-300 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2 pt-1">
                    <a
                      href={`tel:${c.telefono}`}
                      className="inline-flex items-center gap-1 text-xs bg-[#041A3B] px-3 py-1.5 rounded-lg"
                    >
                      <Phone className="h-3.5 w-3.5 text-sky-400" /> {c.telefono}
                    </a>
                    <span className="inline-flex items-center gap-1 text-xs bg-emerald-600 px-3 py-1.5 rounded-lg font-semibold">
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
