'use client';

import { useState } from 'react';
import { Camera, Loader2, CheckCircle2, FileCheck2 } from 'lucide-react';

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function DelegadoActaClient() {
  const [codigoColegio, setCodigoColegio] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    codigo_colegio_raw: string;
    votos_propios: number;
    total_votos: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file?: File) {
    if (!file) return;
    setPreview(await fileToDataUrl(file));
    setResult(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!preview) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/scan-acta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actaImage: preview,
          codigo_colegio: codigoColegio || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'No se pudo procesar el acta');
      setResult(data.acta);
      setPreview(null);
      setCodigoColegio('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar acta');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
      <div>
        <h1 className="text-lg font-bold flex items-center gap-2">
          <FileCheck2 className="h-5 w-5 text-emerald-400" /> Conteo Rápido (5:00 PM)
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Toma una foto clara del acta de escrutinio. La IA lee los números al instante y guarda la
          foto como respaldo legal.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Código de Colegio / Mesa (opcional si es legible en el acta)
          </label>
          <input
            value={codigoColegio}
            onChange={(e) => setCodigoColegio(e.target.value)}
            placeholder="0142"
            className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
          />
        </div>

        <label className="cursor-pointer border-2 border-dashed border-slate-700 hover:border-emerald-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 bg-slate-950/60">
          <Camera className="h-7 w-7 text-emerald-400" />
          <span className="text-sm font-medium">
            {preview ? 'Foto del acta lista ✓' : 'Tomar foto del Acta de Escrutinio'}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-200 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> Acta registrada en el Conteo Rápido
            </p>
            <p className="text-xs">
              Colegio: <span className="font-mono">{result.codigo_colegio_raw}</span> · Votos
              propios: <strong>{result.votos_propios}</strong> · Total mesa:{' '}
              <strong>{result.total_votos}</strong>
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={!preview || loading}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-40"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? 'Leyendo acta con IA y guardando respaldo...' : 'Enviar Acta al Conteo Rápido'}
        </button>
      </form>
    </div>
  );
}
