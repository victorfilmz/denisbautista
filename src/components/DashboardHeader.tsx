'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck, HelpCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getRoleLabel } from '@/lib/utils';
import type { UserRole } from '@/types/database';

const ROLE_HELP: Record<UserRole, string[]> = {
  alcaldesa: [
    '1. Revisa arriba tu Fuerza Real (votos únicos) y los colegios que necesitan refuerzo.',
    '2. Crea Candidatos a Regidores y Dirigentes en «Crear Equipo» y envíales su acceso por WhatsApp.',
    '3. Usa el botón «Resumen Inteligente (IA)» para ver dónde enfocar esfuerzos cada semana.',
  ],
  regidor: [
    '1. Crea a tus Coordinadores y Dirigentes abajo con su Cédula y PIN de 6 dígitos.',
    '2. Envíales su acceso por WhatsApp para que empiecen a escanear cédulas.',
    '3. También puedes escanear simpatizantes directamente desde tu celular.',
  ],
  coordinador: [
    '1. Agrega a los Dirigentes de tu zona abajo con su Cédula y PIN.',
    '2. Supervisa el avance de cada dirigente contra su meta en tiempo real.',
    '3. Apoya a los dirigentes que vayan rezagados antes del Día D.',
  ],
  dirigente: [
    '1. Toca «Foto Frente» y «Foto Reverso» de la cédula y pulsa «Escanear con Groq Vision».',
    '2. Escribe el WhatsApp, marca si necesita transporte y pulsa «Guardar Votante».',
    '3. El Día D busca al votante en tu lista y toca «Marcar voto» cuando ya haya votado.',
  ],
  call_center: [
    '1. Toca el botón azul «Llamar» para contactar al simpatizante en pantalla.',
    '2. Confirma si apoya el proyecto y sus datos de colegio electoral.',
    '3. Marca «Verificado» o «Dudoso» para pasar automáticamente al siguiente.',
  ],
  chofer: [
    '1. Revisa la dirección y llama al simpatizante si necesitas ubicarlo.',
    '2. Toca «Recogido» cuando suba al vehículo.',
    '3. Toca «En recinto» al dejarlo en su colegio electoral.',
  ],
  delegado: [
    '1. Al cerrar la mesa (5:00 PM), toma una foto clara del Acta de Escrutinio.',
    '2. Pulsa «Enviar Acta al Conteo Rápido» para que la IA lea los números al instante.',
    '3. La foto queda guardada automáticamente como respaldo legal.',
  ],
};

interface Props {
  fullName: string;
  role: UserRole;
}

export function DashboardHeader({ fullName, role }: Props) {
  const router = useRouter();
  const [showHelp, setShowHelp] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 bg-[#003B7A]/95 backdrop-blur border-b-2 border-[#38BDF8]/40 px-4 py-3 shadow-md">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-sm shrink-0">
            <img
              src="/prm-logo.png"
              alt="Logo PRM"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-white">{fullName}</p>
            <p className="text-[11px] text-sky-300 font-semibold flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" /> {getRoleLabel(role)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-sky-200 hover:text-white bg-white/10 border border-white/20 px-2.5 py-1.5 rounded-lg font-medium"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Ayuda
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs text-white hover:bg-white/15 bg-white/10 border border-white/25 px-3 py-1.5 rounded-lg font-medium"
          >
            <LogOut className="h-3.5 w-3.5" /> Salir
          </button>
        </div>
      </div>
      {showHelp && (
        <div className="max-w-6xl mx-auto mt-3 bg-[#041A3B] border border-sky-400/30 rounded-xl p-3.5 text-xs text-sky-100 space-y-1">
          <p className="font-bold text-sky-300 mb-1">¿Cómo usar esta pantalla? (3 pasos rápidos)</p>
          {ROLE_HELP[role].map((step, i) => (
            <p key={i}>{step}</p>
          ))}
        </div>
      )}
    </header>
  );
}
