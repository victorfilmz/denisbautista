'use client';

import { useState, useEffect } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  WifiOff,
  RefreshCw,
  AlertCircle,
  Car,
} from 'lucide-react';
import { enqueueOfflineVotante, offlineDb, syncPendingVotantes } from '@/lib/offline/db';

interface Props {
  onRegistered?: () => void;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function CedulaScannerForm({ onRegistered }: Props) {
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);

  const [nombre, setNombre] = useState('');
  const [cedula, setCedula] = useState('');
  const [colegio, setColegio] = useState('');
  const [recinto, setRecinto] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [necesitaTransporte, setNecesitaTransporte] = useState(false);
  const [direccionRecogida, setDireccionRecogida] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );

  async function refreshPendingCount() {
    const count = await offlineDb.offlineVotantes.where('synced').equals(0).count();
    setPendingCount(count);
  }

  useEffect(() => {
    let active = true;
    offlineDb.offlineVotantes
      .where('synced')
      .equals(0)
      .count()
      .then((count) => {
        if (active) setPendingCount(count);
      });

    const handleOnline = async () => {
      setIsOnline(true);
      const res = await syncPendingVotantes();
      await refreshPendingCount();
      if (res.synced > 0) {
        setFeedback({
          type: 'ok',
          text: `Conexión recuperada: ${res.synced} registro(s) sincronizado(s) automáticamente.`,
        });
        onRegistered?.();
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [onRegistered]);

  async function handleFileChange(side: 'front' | 'back', file?: File) {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (side === 'front') setFrontPreview(dataUrl);
    else setBackPreview(dataUrl);
  }

  async function handleScanWithAI() {
    if (!frontPreview) {
      setFeedback({ type: 'err', text: 'Toma primero la foto del frente de la cédula.' });
      return;
    }
    if (!isOnline) {
      setFeedback({
        type: 'warn',
        text: 'Sin señal: completa los datos manualmente y se guardarán en el teléfono.',
      });
      return;
    }

    setScanning(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/ai/scan-cedula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frontImage: frontPreview, backImage: backPreview ?? undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error ?? 'Error al leer la cédula.' });
        return;
      }

      setNombre(data.nombre_completo ?? '');
      setCedula(data.cedula ?? '');
      setColegio(data.codigo_colegio ?? '');
      setRecinto(data.nombre_recinto ?? '');
      // Privacidad: limpiar las imágenes de memoria inmediatamente
      setFrontPreview(null);
      setBackPreview(null);
      setFeedback({
        type: 'ok',
        text: 'Datos extraídos con IA. Las fotos fueron descartadas por privacidad.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Error de red al escanear con IA.' });
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    // GPS OBLIGATORIO anti-fraude: no se permite guardar sin ubicación activa
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setSaving(false);
      setFeedback({
        type: 'err',
        text: 'Tu dispositivo no soporta GPS. Es obligatorio activar la ubicación para registrar personas.',
      });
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
      setSaving(false);
      setFeedback({
        type: 'err',
        text: 'GPS obligatorio: activa la ubicación de tu celular y presiona "Permitir" en el navegador para poder guardar.',
      });
      return;
    }

    const payload = {
      cedula,
      nombre_completo: nombre,
      whatsapp,
      codigo_colegio: colegio,
      nombre_recinto: recinto,
      necesita_transporte: necesitaTransporte,
      direccion_recogida: direccionRecogida,
      lat: coords.lat,
      lng: coords.lng,
    };

    try {
      if (!navigator.onLine) {
        await enqueueOfflineVotante(payload);
        await refreshPendingCount();
        resetForm();
        setFeedback({
          type: 'warn',
          text: 'Guardado en modo Sin Conexión. Se sincronizará automáticamente al recuperar señal.',
        });
        return;
      }

      const res = await fetch('/api/votantes/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error ?? 'No se pudo guardar.' });
        return;
      }

      resetForm();
      setFeedback({
        type: data.es_duplicado ? 'warn' : 'ok',
        text: data.mensaje ?? 'Votante guardado.',
      });
      onRegistered?.();
    } catch {
      await enqueueOfflineVotante(payload);
      await refreshPendingCount();
      resetForm();
      setFeedback({
        type: 'warn',
        text: 'Sin respuesta del servidor: guardado localmente para sincronizar luego.',
      });
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setNombre('');
    setCedula('');
    setColegio('');
    setRecinto('');
    setWhatsapp('');
    setNecesitaTransporte(false);
    setDireccionRecogida('');
    setFrontPreview(null);
    setBackPreview(null);
  }

  async function handleManualSync() {
    const res = await syncPendingVotantes();
    await refreshPendingCount();
    if (res.synced > 0) {
      setFeedback({ type: 'ok', text: `${res.synced} registro(s) sincronizado(s).` });
      onRegistered?.();
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Registrar Votante (menos de 10s)</h2>
          <p className="text-xs text-slate-400">
            Escanea frente y reverso o llena manualmente en zonas sin señal.
          </p>
        </div>
        {!isOnline && (
          <span className="inline-flex items-center gap-1.5 text-xs bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full">
            <WifiOff className="h-3.5 w-3.5" /> Offline
          </span>
        )}
      </div>

      {pendingCount > 0 && (
        <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200">
          <span>Tienes {pendingCount} registro(s) pendiente(s) por sincronizar.</span>
          {isOnline && (
            <button
              type="button"
              onClick={handleManualSync}
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sincronizar ahora
            </button>
          )}
        </div>
      )}

      {/* Captura de cámara frente / reverso */}
      <div className="grid grid-cols-2 gap-3">
        <label className="cursor-pointer border border-dashed border-slate-700 hover:border-emerald-500 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 text-center bg-slate-950/60">
          <Camera className="h-5 w-5 text-emerald-400" />
          <span className="text-xs font-medium">
            {frontPreview ? 'Frente listo ✓' : 'Foto Frente'}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange('front', e.target.files?.[0])}
          />
        </label>

        <label className="cursor-pointer border border-dashed border-slate-700 hover:border-emerald-500 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 text-center bg-slate-950/60">
          <Camera className="h-5 w-5 text-emerald-400" />
          <span className="text-xs font-medium">
            {backPreview ? 'Reverso listo ✓' : 'Foto Reverso'}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange('back', e.target.files?.[0])}
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleScanWithAI}
        disabled={scanning || !frontPreview}
        className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-sm font-semibold flex items-center justify-center gap-2"
      >
        {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
        {scanning ? 'Leyendo cédula con IA...' : 'Escanear Cédula con Groq Vision'}
      </button>

      {feedback && (
        <div
          className={`rounded-xl p-3 text-xs flex items-start gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : feedback.type === 'warn'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nombre completo *</label>
            <input
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="María Rodríguez Pérez"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cédula *</label>
            <input
              required
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="001-1234567-8"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Colegio Electoral / Mesa</label>
            <input
              value={colegio}
              onChange={(e) => setColegio(e.target.value)}
              placeholder="0142"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Recinto</label>
            <input
              value={recinto}
              onChange={(e) => setRecinto(e.target.value)}
              placeholder="Escuela Primaria Juan Pablo Duarte"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">WhatsApp del votante</label>
          <input
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="809-555-0000"
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={necesitaTransporte}
            onChange={(e) => setNecesitaTransporte(e.target.checked)}
            className="h-4 w-4 accent-emerald-500"
          />
          <Car className="h-4 w-4 text-emerald-400" />
          <span className="text-sm">Necesita transporte el Día D</span>
        </label>

        {necesitaTransporte && (
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Dirección o punto de recogida
            </label>
            <input
              value={direccionRecogida}
              onChange={(e) => setDireccionRecogida(e.target.value)}
              placeholder="Calle Duarte #45, frente al colmado"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar Votante
        </button>
      </form>
    </div>
  );
}
