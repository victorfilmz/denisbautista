'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Send, Loader2, Sparkles, ExternalLink } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
  actionUrl?: string;
  actionLabel?: string;
}

const SUGGESTIONS = [
  'Dame un reporte completo de cómo vamos hoy',
  '¿Qué colegios electorales están más débiles?',
  'Crea un evento de juramentación Juventud PRM en el Club Central',
];

export function AlcaldesaAiCommander() {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'ai',
      text: 'Hola Denis. Soy tu Comandante IA (Groq). Pídeme reportes, crear regidores/dirigentes, activar Kill Switch, publicar candidatos o crear eventos QR.',
    },
  ]);

  async function sendCommand(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/commander', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'ai', text: data.error ?? 'Error al ejecutar la instrucción.' },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: data.reply,
          actionUrl: data.actionUrl,
          actionLabel: data.actionLabel,
        },
      ]);

      if (data.refresh) {
        router.refresh();
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: 'Sin conexión con el servidor.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-gradient-to-br from-[#003B7A]/60 via-slate-900 to-slate-900 border border-sky-400/30 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#0052A5] flex items-center justify-center shadow">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-1.5">
              Comandante IA (Groq) <Sparkles className="h-4 w-4 text-sky-300" />
            </h2>
            <p className="text-xs text-sky-200/80">
              Controla todo el sistema con instrucciones en español
            </p>
          </div>
        </div>
      </div>

      {/* Sugerencias rápidas */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendCommand(s)}
            className="text-[11px] bg-slate-950/80 hover:bg-[#0052A5]/40 border border-sky-400/25 text-sky-100 px-3 py-1.5 rounded-full transition"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Historial */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 max-h-64 overflow-y-auto space-y-2.5">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`text-xs rounded-xl px-3.5 py-2.5 max-w-[90%] whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-[#0052A5] text-white ml-auto'
                : 'bg-slate-900 border border-slate-800 text-slate-200'
            }`}
          >
            <p>{m.text}</p>
            {m.actionUrl && (
              <a
                href={m.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg font-semibold"
              >
                <ExternalLink className="h-3 w-3" /> {m.actionLabel || 'Abrir enlace'}
              </a>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-sky-300 flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Ejecutando con Groq IA...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendCommand(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ej: Crea un dirigente Carlos Pérez, cédula 001-1234567-8, PIN 123456..."
          className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-40"
        >
          <Send className="h-4 w-4" /> Enviar
        </button>
      </form>
    </section>
  );
}
