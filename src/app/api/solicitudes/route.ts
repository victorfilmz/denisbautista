import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeCedula, normalizePhone } from '@/lib/utils';

const solicitudSchema = z.object({
  nombre_completo: z.string().min(3, 'Nombre completo requerido'),
  cedula: z.string().min(6, 'Cédula requerida'),
  cargo: z.enum(['alcalde', 'regidor', 'diputado', 'senador']),
  demarcacion: z.string().min(2, 'Municipio o provincia requerido'),
  telefono: z.string().min(7, 'Teléfono / WhatsApp requerido'),
  email: z.string().email().optional().or(z.literal('')),
  partido: z.string().optional().default('PRM'),
  lat: z.number({ message: 'Debes activar tu ubicación GPS para completar el registro.' }),
  lng: z.number({ message: 'Debes activar tu ubicación GPS para completar el registro.' }),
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
