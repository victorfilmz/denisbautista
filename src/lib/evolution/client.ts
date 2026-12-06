import { normalizePhone } from '@/lib/utils';

interface SendWhatsAppResult {
  ok: boolean;
  error?: string;
}

/**
 * Cliente para Evolution API (WhatsApp).
 * Envía mensajes de texto personalizados con manejo seguro de errores.
 */
export async function sendWhatsAppMessage(
  phoneRaw: string,
  text: string
): Promise<SendWhatsAppResult> {
  const baseUrl = process.env.EVOLUTION_API_URL?.replace(/\/$/, '');
  const apiKey = process.env.EVOLUTION_API_KEY;
  const instance = process.env.EVOLUTION_INSTANCE_NAME;

  if (!baseUrl || !apiKey || !instance) {
    return { ok: false, error: 'Evolution API no configurada en variables de entorno.' };
  }

  let digits = normalizePhone(phoneRaw);
  // Si es número local RD de 10 dígitos (809/829/849), anteponer código de país 1
  if (digits.length === 10 && /^(809|829|849)/.test(digits)) {
    digits = `1${digits}`;
  }

  try {
    const res = await fetch(`${baseUrl}/message/sendText/${instance}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: apiKey,
      },
      body: JSON.stringify({
        number: digits,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `HTTP ${res.status}: ${errText.slice(0, 160)}` };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error de red' };
  }
}

export function renderDayDMessage(
  tipo: 'apertura_7am' | 'recordatorio_130pm',
  nombre: string,
  colegio: string,
  recinto: string
): string {
  const primerNombre = nombre.split(' ')[0] || nombre;
  if (tipo === 'apertura_7am') {
    return `Buenos días ${primerNombre}, hoy es el gran día. Te recordamos que tu voto es en el Colegio ${colegio || 'asignado'}, ${recinto || 'tu recinto electoral'}. ¡Contamos contigo!`;
  }
  return `Hola ${primerNombre}, aún estás a tiempo de ejercer tu voto en el Colegio ${colegio || 'asignado'}, ${recinto || 'tu recinto electoral'}. Si necesitas transporte avísale a tu dirigente. ¡Tu voto hace la diferencia!`;
}
