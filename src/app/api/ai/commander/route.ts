import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeCedula, normalizePhone } from '@/lib/utils';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

const requestSchema = z.object({
  message: z.string().min(2).max(1000),
});

interface AiPlan {
  action: 'reply' | 'create_user' | 'kill_switch' | 'create_candidato' | 'create_evento';
  reply: string;
  params?: Record<string, unknown>;
}

export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa']);
  if (!auth) {
    return NextResponse.json({ error: 'Solo la Alcaldesa puede usar el Comandante IA.' }, { status: 403 });
  }

  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    return NextResponse.json({ error: 'GROQ_API_KEY no configurada.' }, { status: 500 });
  }

  try {
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Escribe una instrucción válida.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const [
      { count: fuerzaReal },
      { count: duplicados },
      { count: yaVotaron },
      { data: perfiles },
      { data: votantesSample },
    ] = await Promise.all([
      admin.from('votantes').select('*', { count: 'exact', head: true }),
      admin.from('registros_dirigentes').select('*', { count: 'exact', head: true }).eq('es_duplicado', true),
      admin.from('votantes').select('*', { count: 'exact', head: true }).eq('ya_voto', true),
      admin.from('profiles').select('id, full_name, role, cedula, is_active, meta_votantes').limit(100),
      admin.from('votantes').select('codigo_colegio_raw, nombre_recinto_raw').limit(500),
    ]);

    const colegiosCount: Record<string, number> = {};
    for (const v of votantesSample ?? []) {
      const k = v.codigo_colegio_raw || 'Sin colegio';
      colegiosCount[k] = (colegiosCount[k] ?? 0) + 1;
    }

    const contextData = {
      alcaldesa: auth.profile.full_name,
      fuerza_real_unicos: fuerzaReal ?? 0,
      duplicados_filtrados: duplicados ?? 0,
      ya_votaron: yaVotaron ?? 0,
      equipo: perfiles ?? [],
      votos_por_colegio: colegiosCount,
    };

    const groqRes = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.GROQ_TEXT_MODEL ?? 'llama-3.3-70b-versatile',
        temperature: 0.15,
        max_tokens: 700,
        messages: [
          {
            role: 'system',
            content: `Eres el Comandante IA oficial de la campaña electoral PRM de Denis Bautista.
Responde SIEMPRE con un JSON válido (sin markdown ni texto fuera del JSON) con esta estructura:
{
  "action": "reply" | "create_user" | "kill_switch" | "create_candidato" | "create_evento",
  "reply": "Respuesta clara y concisa en español para la Alcaldesa",
  "params": { ... }
}

Acciones disponibles:
1. "reply": Para preguntas, reportes, análisis de colegios, estrategias o cuando falten datos para ejecutar una acción.
2. "create_user": params = { "full_name": string, "cedula": string, "role": "regidor"|"coordinador"|"dirigente"|"call_center"|"chofer"|"delegado", "pin": "6 dígitos", "phone": string?, "meta_votantes": number? }. Si falta nombre, cédula o PIN, usa "reply" y pídelos.
3. "kill_switch": params = { "target_name_or_cedula": string, "block": boolean }.
4. "create_candidato": params = { "cargo": "alcaldesa"|"regidor", "nombre_completo": string, "telefono": string?, "zona": string?, "eslogan": string?, "propuestas": string[] }.
5. "create_evento": params = { "titulo": string, "tipo": "juramentacion"|"reunion"|"juventud"|"mujeres", "lugar": string? }.

Datos actuales en tiempo real:
${JSON.stringify(contextData)}`,
          },
          { role: 'user', content: parsed.data.message },
        ],
      }),
    });

    if (!groqRes.ok) {
      return NextResponse.json({ error: 'Error consultando a Groq IA.' }, { status: 500 });
    }

    const groqJson = await groqRes.json();
    const raw: string = groqJson?.choices?.[0]?.message?.content ?? '{}';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    const plan = JSON.parse(cleaned) as AiPlan;

    const origin = new URL(request.url).origin;

    // Ejecutar acción solicitada
    if (plan.action === 'create_user' && plan.params) {
      const p = plan.params;
      const cedula = normalizeCedula(String(p.cedula ?? ''));
      const pin = String(p.pin ?? '').replace(/\D/g, '').slice(0, 6);
      const fullName = String(p.full_name ?? '').trim();
      const role = String(p.role ?? 'dirigente');

      if (!fullName || cedula.length < 6 || pin.length !== 6) {
        return NextResponse.json({
          reply: 'Para crear el usuario necesito Nombre completo, Cédula y PIN de 6 dígitos.',
        });
      }

      const cedDigits = cedula.replace(/\D/g, '');
      const email = `${cedDigits}@campana.local`;
      const phone = p.phone ? normalizePhone(String(p.phone)) : null;

      const { data: created, error: authErr } = await admin.auth.admin.createUser({
        email,
        password: `Pin#${pin}!Secure`,
        email_confirm: true,
      });
      if (authErr || !created.user) {
        return NextResponse.json({ reply: `No pude crear el usuario: ${authErr?.message}` });
      }

      const pinHash = await bcrypt.hash(pin, 10);
      const { error: profErr } = await admin.from('profiles').insert({
        id: created.user.id,
        role,
        full_name: fullName,
        cedula,
        phone,
        email,
        parent_id: auth.userId,
        regidor_id: role === 'regidor' ? created.user.id : null,
        meta_votantes: Number(p.meta_votantes ?? 25),
        pin_hash: pinHash,
        is_active: true,
      });

      if (profErr) {
        await admin.auth.admin.deleteUser(created.user.id);
        return NextResponse.json({ reply: `Error al guardar perfil: ${profErr.message}` });
      }

      const waText = encodeURIComponent(
        `Hola ${fullName}, ya tienes acceso a la plataforma PRM:\nEnlace: ${origin}/login\nCédula: ${cedula}\nPIN: ${pin}`
      );
      return NextResponse.json({
        reply: `✓ Usuario creado: ${fullName} (${role}) · Cédula: ${cedula} · PIN: ${pin}.`,
        actionUrl: `https://wa.me/${phone ? (phone.length === 10 ? `1${phone}` : phone) : ''}?text=${waText}`,
        actionLabel: 'Enviar acceso por WhatsApp',
        refresh: true,
      });
    }

    if (plan.action === 'kill_switch' && plan.params) {
      const target = String(plan.params.target_name_or_cedula ?? '').toLowerCase();
      const block = Boolean(plan.params.block ?? true);
      const match = (perfiles ?? []).find(
        (u) =>
          u.full_name.toLowerCase().includes(target) ||
          (u.cedula && u.cedula.replace(/\D/g, '') === target.replace(/\D/g, ''))
      );
      if (!match) {
        return NextResponse.json({ reply: `No encontré a ningún miembro llamado "${target}".` });
      }
      await admin
        .from('profiles')
        .update({ is_active: !block, active_session_id: block ? null : undefined })
        .eq('id', match.id);
      await admin.auth.admin.updateUserById(match.id, {
        ban_duration: block ? '876000h' : 'none',
      });
      return NextResponse.json({
        reply: block
          ? `✓ Kill Switch activado para ${match.full_name}. Acceso revocado; sus votantes siguen seguros.`
          : `✓ Acceso reactivado para ${match.full_name}.`,
        refresh: true,
      });
    }

    if (plan.action === 'create_candidato' && plan.params) {
      const p = plan.params;
      const { error } = await admin.from('candidatos_publicos').insert({
        cargo: p.cargo === 'alcaldesa' ? 'alcaldesa' : 'regidor',
        nombre_completo: String(p.nombre_completo ?? ''),
        telefono: p.telefono ? String(p.telefono) : null,
        whatsapp: p.telefono ? String(p.telefono) : null,
        zona: p.zona ? String(p.zona) : null,
        eslogan: p.eslogan ? String(p.eslogan) : null,
        propuestas: Array.isArray(p.propuestas) ? p.propuestas : [],
        activo: true,
      });
      if (error) {
        return NextResponse.json({ reply: `Error publicando candidato: ${error.message}` });
      }
      return NextResponse.json({
        reply: `✓ Candidato ${p.nombre_completo} publicado en /candidatos.`,
        actionUrl: `${origin}/candidatos`,
        actionLabel: 'Ver en /candidatos',
        refresh: true,
      });
    }

    if (plan.action === 'create_evento' && plan.params) {
      const p = plan.params;
      const codigoQr = crypto.randomBytes(4).toString('hex').toUpperCase();
      const { error } = await admin.from('eventos_campana').insert({
        titulo: String(p.titulo ?? 'Evento PRM'),
        tipo: String(p.tipo ?? 'reunion'),
        lugar: p.lugar ? String(p.lugar) : null,
        codigo_qr: codigoQr,
        creado_por: auth.userId,
        activo: true,
      });
      if (error) {
        return NextResponse.json({ reply: `Error creando evento: ${error.message}` });
      }
      const eventUrl = `${origin}/eventos/${codigoQr}`;
      return NextResponse.json({
        reply: `✓ Evento "${p.titulo}" creado. Enlace de check-in: ${eventUrl}`,
        actionUrl: eventUrl,
        actionLabel: 'Abrir página de Check-in',
        refresh: true,
      });
    }

    return NextResponse.json({ reply: plan.reply || 'Listo.' });
  } catch (err) {
    console.error('Error en Comandante IA:', err);
    return NextResponse.json({ error: 'No pude procesar esa orden con la IA.' }, { status: 500 });
  }
}
