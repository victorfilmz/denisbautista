import Link from 'next/link';
import { Phone, MessageCircle, MapPin, CheckCircle2, Award, Users, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { normalizePhone } from '@/lib/utils';
import type { CandidatoPublico } from '@/types/database';

function getWhatsAppUrl(phone: string, candidateName: string): string {
  let digits = normalizePhone(phone);
  if (digits.length === 10 && /^(809|829|849)/.test(digits)) {
    digits = `1${digits}`;
  }
  const text = encodeURIComponent(
    `Hola ${candidateName}, soy simpatizante y quiero conocer más sobre sus propuestas.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export default async function CandidatosPublicPage() {
  let candidatos: CandidatoPublico[] = [];
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );

  if (hasSupabase) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('candidatos_publicos')
        .select('*')
        .eq('activo', true)
        .order('orden', { ascending: true });
      candidatos = (data ?? []) as CandidatoPublico[];
    } catch {
      candidatos = [];
    }
  }
  const alcaldesa = candidatos.find((c) => c.cargo === 'alcaldesa');
  const regidores = candidatos.filter((c) => c.cargo === 'regidor');

  return (
    <div className="min-h-screen bg-[#041A3B] text-white">
      <header className="sticky top-0 z-20 bg-[#0052A5]/95 backdrop-blur border-b-2 border-sky-300/40 px-4 py-3.5 shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center shadow shrink-0">
              <img
                src="/prm-logo.png"
                alt="Logo PRM"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">
                Boleta y Propuestas PRM
              </h1>
              <p className="text-xs text-sky-200">Portal informativo para simpatizantes</p>
            </div>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-white hover:bg-white/20 bg-white/10 border border-white/30 px-3 py-1.5 rounded-lg font-semibold"
          >
            <Lock className="h-3.5 w-3.5" /> Acceso Equipo
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-8">
        {/* Candidata a Alcaldesa destacada */}
        {alcaldesa && (
          <section className="bg-gradient-to-br from-[#0052A5]/70 via-[#08244D] to-[#08244D] border border-sky-400/35 rounded-3xl p-6 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              {alcaldesa.foto_url ? (
                <img
                  src={alcaldesa.foto_url}
                  alt={alcaldesa.nombre_completo}
                  className="w-full max-w-[260px] aspect-square sm:w-56 sm:h-56 mx-auto sm:mx-0 rounded-2xl object-cover object-top border-2 border-sky-300/60 shadow-xl shrink-0"
                />
              ) : (
                <div className="w-40 h-40 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Award className="h-14 w-14 text-emerald-400" />
                </div>
              )}
              <div>
                <span className="inline-block text-[11px] uppercase tracking-wider font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full mb-1">
                  Alcalde / Alcaldesa · PRM
                </span>
                <h2 className="text-2xl font-bold text-white">{alcaldesa.nombre_completo}</h2>
                {alcaldesa.eslogan && (
                  <p className="text-sm text-emerald-200/90 mt-0.5 italic">“{alcaldesa.eslogan}”</p>
                )}
              </div>
            </div>

            {alcaldesa.biografia && (
              <p className="text-sm text-slate-300 leading-relaxed">{alcaldesa.biografia}</p>
            )}

            {Array.isArray(alcaldesa.propuestas) && alcaldesa.propuestas.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Propuestas Principales
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {alcaldesa.propuestas.map((prop, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{prop}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              {alcaldesa.telefono && (
                <a
                  href={`tel:${alcaldesa.telefono}`}
                  className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold"
                >
                  <Phone className="h-4 w-4 text-sky-400" /> {alcaldesa.telefono}
                </a>
              )}
              {(alcaldesa.whatsapp || alcaldesa.telefono) && (
                <a
                  href={getWhatsAppUrl(
                    alcaldesa.whatsapp || alcaldesa.telefono!,
                    alcaldesa.nombre_completo
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" /> Escribir por WhatsApp
                </a>
              )}
            </div>
          </section>
        )}

        {/* Candidatos a Regidores */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold">Regidores / Vocales</h2>
          </div>

          {regidores.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {regidores.map((r) => (
                <article
                  key={r.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-4">
                      {r.foto_url ? (
                        <img
                          src={r.foto_url}
                          alt={r.nombre_completo}
                          className="h-28 w-28 sm:h-32 sm:w-32 rounded-2xl object-cover object-top border-2 border-sky-400/40 shadow-md shrink-0"
                        />
                      ) : (
                        <div className="h-24 w-24 rounded-2xl bg-slate-800 flex items-center justify-center text-2xl font-bold text-sky-400 shrink-0">
                          {r.nombre_completo.charAt(0)}
                        </div>
                      )}
                      <div>
                        <h3 className="font-bold text-base text-white">{r.nombre_completo}</h3>
                        {r.zona && (
                          <p className="text-xs text-slate-400 flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-emerald-400" /> {r.zona}
                          </p>
                        )}
                      </div>
                    </div>

                    {r.eslogan && <p className="text-xs text-emerald-300 italic">“{r.eslogan}”</p>}
                    {r.biografia && <p className="text-sm text-slate-300">{r.biografia}</p>}

                    {Array.isArray(r.propuestas) && r.propuestas.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {r.propuestas.map((p, idx) => (
                          <li key={idx} className="text-xs text-slate-300 flex items-start gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                    {r.telefono && (
                      <a
                        href={`tel:${r.telefono}`}
                        className="inline-flex items-center gap-1.5 text-xs bg-slate-950 hover:bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg font-medium"
                      >
                        <Phone className="h-3.5 w-3.5 text-sky-400" /> {r.telefono}
                      </a>
                    )}
                    {(r.whatsapp || r.telefono) && (
                      <a
                        href={getWhatsAppUrl(r.whatsapp || r.telefono!, r.nombre_completo)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 px-3 py-2 rounded-lg font-semibold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
              Pronto publicaremos los perfiles y propuestas de toda la boleta.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
