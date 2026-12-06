'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserPlus,
  Award,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  Copy,
  Camera,
  PhoneCall,
  Car,
  FileCheck2,
  Globe,
  MessageCircle,
} from 'lucide-react';
import { CedulaScannerForm } from '@/components/CedulaScannerForm';

export function AlcaldesaManagementPanel({
  regidores = [],
}: {
  regidores?: Array<{ id: string; full_name: string }>;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'escanear' | 'usuario' | 'candidato' | 'evento'>('escanear');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [lastEventUrl, setLastEventUrl] = useState<string | null>(null);
  const [lastCreatedWaUrl, setLastCreatedWaUrl] = useState<string | null>(null);

  // Form Usuario
  const [uName, setUName] = useState('');
  const [uCedula, setUCedula] = useState('');
  const [uRole, setURole] = useState('regidor');
  const [uRegidorId, setURegidorId] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uPin, setUPin] = useState('');
  const [uMeta, setUMeta] = useState(25);

  // Form Candidato Público
  const [cCargo, setCCargo] = useState<'alcaldesa' | 'regidor'>('regidor');
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cZona, setCZona] = useState('');
  const [cEslogan, setCEslogan] = useState('');
  const [cPropuestas, setCPropuestas] = useState('');

  // Form Evento
  const [eTitulo, setETitulo] = useState('');
  const [eTipo, setETipo] = useState('juramentacion');
  const [eLugar, setELugar] = useState('');

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: uName,
          cedula: uCedula,
          role: uRole,
          phone: uPhone,
          pin: uPin,
          meta_votantes: Number(uMeta),
          regidor_id: uRegidorId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error creando usuario');
      const waText = encodeURIComponent(
        `Hola ${uName}, ya tienes acceso a la plataforma PRM:\nEnlace: ${window.location.origin}/login\nCédula: ${uCedula}\nPIN: ${uPin}`
      );
      const digits = uPhone.replace(/\D/g, '');
      const waPrefix = digits.length === 10 ? `1${digits}` : digits;
      setLastCreatedWaUrl(
        waPrefix ? `https://wa.me/${waPrefix}?text=${waText}` : `https://wa.me/?text=${waText}`
      );
      setMsg(`Usuario ${uName} (${uRole}) creado exitosamente.`);
      setUName('');
      setUCedula('');
      setUPhone('');
      setUPin('');
      setURegidorId('');
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCandidato(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const propuestas = cPropuestas
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/candidatos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cargo: cCargo,
          nombre_completo: cName,
          telefono: cPhone,
          whatsapp: cPhone,
          zona: cZona,
          eslogan: cEslogan,
          propuestas,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error guardando candidato');
      setMsg(`Candidato ${cName} publicado en /candidatos.`);
      setCName('');
      setCPhone('');
      setCZona('');
      setCEslogan('');
      setCPropuestas('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateEvento(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    setLastEventUrl(null);
    try {
      const res = await fetch('/api/eventos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo: eTitulo, tipo: eTipo, lugar: eLugar }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error creando evento');
      const url = `${window.location.origin}/eventos/${data.evento.codigo_qr}`;
      setLastEventUrl(url);
      setMsg(`Evento "${eTitulo}" creado. Comparte el enlace/QR de check-in.`);
      setETitulo('');
      setELugar('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Accesos rápidos a módulos operativos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Link
          href="/call-center"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 text-sky-300"
        >
          <PhoneCall className="h-4 w-4 shrink-0" /> Call Center (10%)
        </Link>
        <Link
          href="/chofer"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 text-amber-300"
        >
          <Car className="h-4 w-4 shrink-0" /> Rutas Choferes
        </Link>
        <Link
          href="/delegado"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 text-emerald-300"
        >
          <FileCheck2 className="h-4 w-4 shrink-0" /> Conteo Rápido Actas
        </Link>
        <Link
          href="/candidatos"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 text-white"
        >
          <Globe className="h-4 w-4 shrink-0" /> Ver Portal Público
        </Link>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('escanear')}
            className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-semibold ${
              tab === 'escanear' ? 'bg-[#0052A5] text-white' : 'bg-slate-950 text-slate-400'
            }`}
          >
            <Camera className="h-3.5 w-3.5" /> Escanear Cédula
          </button>
          <button
            type="button"
            onClick={() => setTab('usuario')}
            className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-semibold ${
              tab === 'usuario' ? 'bg-[#0052A5] text-white' : 'bg-slate-950 text-slate-400'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" /> Crear Equipo
          </button>
          <button
            type="button"
            onClick={() => setTab('candidato')}
            className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-semibold ${
              tab === 'candidato' ? 'bg-[#0052A5] text-white' : 'bg-slate-950 text-slate-400'
            }`}
          >
            <Award className="h-3.5 w-3.5" /> Publicar Candidato
          </button>
          <button
            type="button"
            onClick={() => setTab('evento')}
            className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-semibold ${
              tab === 'evento' ? 'bg-[#0052A5] text-white' : 'bg-slate-950 text-slate-400'
            }`}
          >
            <CalendarPlus className="h-3.5 w-3.5" /> Crear Evento QR
          </button>
        </div>

        {tab === 'escanear' && (
          <CedulaScannerForm onRegistered={() => router.refresh()} />
        )}

      {msg && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
          </span>
          {lastCreatedWaUrl && (
            <a
              href={lastCreatedWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg font-semibold shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Enviar por WhatsApp
            </a>
          )}
          {lastEventUrl && (
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(lastEventUrl)}
              className="inline-flex items-center gap-1 underline font-semibold shrink-0"
            >
              <Copy className="h-3.5 w-3.5" /> Copiar enlace
            </button>
          )}
        </div>
      )}

      {tab === 'usuario' && (
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Nombre completo"
            value={uName}
            onChange={(e) => setUName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Cédula (001-1234567-8)"
            value={uCedula}
            onChange={(e) => setUCedula(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
          />
          <select
            value={uRole}
            onChange={(e) => setURole(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          >
            <option value="regidor">Regidor</option>
            <option value="coordinador">Coordinador de Zona</option>
            <option value="dirigente">Dirigente / Multiplicador</option>
            <option value="call_center">Operador Call Center</option>
            <option value="chofer">Chofer Día D</option>
            <option value="delegado">Delegado de Mesa</option>
          </select>
          {(uRole === 'dirigente' || uRole === 'coordinador') && regidores.length > 0 && (
            <select
              value={uRegidorId}
              onChange={(e) => setURegidorId(e.target.value)}
              className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            >
              <option value="">Asignar a Candidato a Regidor (opcional)</option>
              {regidores.map((r) => (
                <option key={r.id} value={r.id}>
                  Debajo de: {r.full_name}
                </option>
              ))}
            </select>
          )}
          <input
            required
            placeholder="Teléfono (ej. 8095551234)"
            value={uPhone}
            onChange={(e) => setUPhone(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <input
            required
            maxLength={6}
            placeholder="PIN de 6 dígitos"
            value={uPin}
            onChange={(e) => setUPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
          />
          <input
            type="number"
            min={1}
            placeholder="Meta de votantes"
            value={uMeta}
            onChange={(e) => setUMeta(Number(e.target.value))}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} Crear Usuario
          </button>
        </form>
      )}

      {tab === 'candidato' && (
        <form onSubmit={handleCreateCandidato} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={cCargo}
            onChange={(e) => setCCargo(e.target.value as 'alcaldesa' | 'regidor')}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          >
            <option value="alcaldesa">Candidata a Alcaldesa</option>
            <option value="regidor">Candidato a Regidor</option>
          </select>
          <input
            required
            placeholder="Nombre del candidato"
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <input
            placeholder="Teléfono / WhatsApp"
            value={cPhone}
            onChange={(e) => setCPhone(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <input
            placeholder="Zona / Circunscripción"
            value={cZona}
            onChange={(e) => setCZona(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <input
            placeholder="Eslogan corto"
            value={cEslogan}
            onChange={(e) => setCEslogan(e.target.value)}
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <textarea
            rows={3}
            placeholder="Propuestas (una por línea)"
            value={cPropuestas}
            onChange={(e) => setCPropuestas(e.target.value)}
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} Publicar en /candidatos
          </button>
        </form>
      )}

      {tab === 'evento' && (
        <form onSubmit={handleCreateEvento} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Título (ej. Juramentación Juventud Zona 2)"
            value={eTitulo}
            onChange={(e) => setETitulo(e.target.value)}
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <select
            value={eTipo}
            onChange={(e) => setETipo(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          >
            <option value="juramentacion">Juramentación</option>
            <option value="reunion">Reunión Barrial</option>
            <option value="juventud">Frente de Juventud</option>
            <option value="mujeres">Frente de Mujeres</option>
          </select>
          <input
            placeholder="Lugar / Dirección"
            value={eLugar}
            onChange={(e) => setELugar(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />} Generar Enlace / QR de Check-in
          </button>
        </form>
      )}
      </div>
    </div>
  );
}
