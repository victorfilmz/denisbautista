import { notFound } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { EventoCheckinForm } from '@/components/EventoCheckinForm';

export default async function EventoCheckinPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const supabase = await createClient();

  const { data: evento } = await supabase
    .from('eventos_campana')
    .select('*')
    .eq('codigo_qr', codigo.toUpperCase())
    .eq('activo', true)
    .single();

  if (!evento) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="space-y-1">
          <span className="inline-block text-[11px] uppercase tracking-wider font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
            Check-in · {evento.tipo}
          </span>
          <h1 className="text-xl font-bold">{evento.titulo}</h1>
          {evento.lugar && (
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" /> {evento.lugar}
            </p>
          )}
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />{' '}
            {new Date(evento.fecha).toLocaleDateString('es-DO', {
              dateStyle: 'medium',
            })}
          </p>
        </div>

        <EventoCheckinForm eventoId={evento.id} />
      </div>
    </div>
  );
}
