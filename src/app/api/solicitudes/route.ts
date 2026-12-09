import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeCedula, normalizePhone } from '@/lib/utils';

const solicitudSchema = z.object({
  nombre_completo: z.string().min(3, 'Nombre completo requerido').max(200),
  cedula: z.string().refine((v) => v.replace(/\D/g, '').length === 11, {
    message: 'La cédula debe tener exactamente 11 dígitos',
  }),
  cargo: z.enum(['alcalde', 'regidor', 'diputado', 'senador']),
  demarcacion: z.string().min(2, 'Municipio o provincia requerido').max(200),
  telefono: z
    .string()
    .min(7, 'Teléfono / WhatsApp requerido')
    .max(30)
    .refine((v) => /^\+?\d{7,15}$/.test(v.replace(/[\s()-]/g, '')), {
      message: 'Teléfono inválido',
    }),
  email: z.string().email().optional().or(z.literal('')),
  partido: z.string().max(100).optional().default('PRM'),
  lat: z
    .number({ message: 'Debes activar tu ubicación GPS para completar el registro.' })
    .min(-90)
    .max(90),
  lng: z
    .number({ message: 'Debes activar tu ubicación GPS para completar el registro.' })
    .min(-180)
    .max(180),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = solicitudSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin.from('solicitudes_candidatos').insert({
      nombre_completo: parsed.data.nombre_completo.trim(),
      cedula: normalizeCedula(parsed.data.cedula),
      cargo: parsed.data.cargo,
      demarcacion: parsed.data.demarcacion.trim(),
      telefono: normalizePhone(parsed.data.telefono),
      email: parsed.data.email?.trim() || null,
      partido: parsed.data.partido.trim() || 'PRM',
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      estado: 'pendiente',
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message:
        '¡Solicitud enviada! El Superadministrador revisará tus datos y te enviará tus credenciales por WhatsApp al aprobar tu campaña.',
    });
  } catch (err) {
    console.error('Error en /api/solicitudes:', err);
    return NextResponse.json({ error: 'Error interno al enviar solicitud.' }, { status: 500 });
  }
}
