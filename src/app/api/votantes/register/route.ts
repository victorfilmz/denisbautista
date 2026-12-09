import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { sendWhatsAppMessage } from '@/lib/evolution/client';

const registerVotanteSchema = z.object({
  cedula: z
    .string()
    .refine((v) => v.replace(/\D/g, '').length === 11, {
      message: 'La cédula debe tener exactamente 11 dígitos',
    }),
  nombre_completo: z.string().min(2, 'Nombre completo requerido').max(200),
  whatsapp: z
    .string()
    .max(30)
    .optional()
    .default('')
    .refine((v) => v === '' || /^\+?\d{7,15}$/.test(v.replace(/[\s()-]/g, '')), {
      message: 'WhatsApp inválido',
    }),
  codigo_colegio: z.string().optional().default(''),
  nombre_recinto: z.string().optional().default(''),
  necesita_transporte: z.boolean().default(false),
  direccion_recogida: z.string().optional().default(''),
  lat: z
    .number({ message: 'Debes activar el GPS / Ubicación en tu celular para registrar votantes.' })
    .min(-90)
    .max(90),
  lng: z
    .number({ message: 'Debes activar el GPS / Ubicación en tu celular para registrar votantes.' })
    .min(-180)
    .max(180),
});

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa', 'regidor', 'coordinador', 'dirigente']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = registerVotanteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('registrar_votante_seguro', {
      p_cedula: parsed.data.cedula,
      p_nombre_completo: parsed.data.nombre_completo,
      p_whatsapp: parsed.data.whatsapp || null,
      p_codigo_colegio: parsed.data.codigo_colegio || null,
      p_nombre_recinto: parsed.data.nombre_recinto || null,
      p_necesita_transporte: parsed.data.necesita_transporte,
      p_direccion_recogida: parsed.data.direccion_recogida || null,
      p_lat: parsed.data.lat ?? null,
      p_lng: parsed.data.lng ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Fidelización automática: solo si el votante es nuevo y tiene WhatsApp,
        // enviar bienvenida con enlace a /candidatos. Si ya existía en la campaña
        // (aunque sea nuevo para este dirigente), no reenviar el mensaje.
        if (data && data.es_nuevo && parsed.data.whatsapp?.trim()) {
      const origin = new URL(request.url).origin;
      const primerNombre = parsed.data.nombre_completo.trim().split(' ')[0] || 'amigo(a)';
      const welcomeText = `¡Hola ${primerNombre}! Gracias por sumarte a nuestro proyecto. Conoce a nuestros candidatos, teléfonos y propuestas aquí: ${origin}/candidatos`;
      // Fire-and-forget seguro para no retrasar la respuesta en calle
      sendWhatsAppMessage(parsed.data.whatsapp, welcomeText).catch(() => {});
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error('Error registrando votante:', err);
    return NextResponse.json({ error: 'Error interno al guardar votante.' }, { status: 500 });
  }
}
