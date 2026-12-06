import type { ActaScanResult, CedulaScanResult } from '@/types/database';
import { normalizeCedula } from '@/lib/utils';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

function getGroqApiKey(): string {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    throw new Error('GROQ_API_KEY no está configurada en el servidor.');
  }
  return key;
}

function getVisionModel(): string {
  return process.env.GROQ_VISION_MODEL ?? 'meta-llama/llama-4-scout-17b-16e-instruct';
}

function getTextModel(): string {
  return process.env.GROQ_TEXT_MODEL ?? 'llama-3.3-70b-versatile';
}

function parseJsonSafe<T>(content: string): T {
  const cleaned = content
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

/**
 * Extrae datos de cédula (frente y reverso) procesando las imágenes SOLO en memoria.
 */
export async function scanCedulaWithGroq(
  frontDataUrl: string,
  backDataUrl?: string
): Promise<CedulaScanResult> {
  const content: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `Analiza las fotos de esta cédula de identidad y electoral (frente y reverso).
Devuelve ÚNICAMENTE un JSON válido sin texto adicional con estas claves exactas:
{
  "nombre_completo": "Nombre y apellidos completos",
  "cedula": "000-0000000-0",
  "codigo_colegio": "Número de colegio electoral o mesa (ej. 0142)",
  "nombre_recinto": "Nombre del recinto o escuela donde vota",
  "confianza": "alta" | "media" | "baja"
}
Si algún campo no es legible, déjalo como cadena vacía "".`,
    },
    { type: 'image_url', image_url: { url: frontDataUrl } },
  ];

  if (backDataUrl) {
    content.push({ type: 'image_url', image_url: { url: backDataUrl } });
  }

  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getGroqApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: getVisionModel(),
      temperature: 0.1,
      max_tokens: 400,
      messages: [{ role: 'user', content }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Vision error (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawContent: string = json?.choices?.[0]?.message?.content ?? '{}';
  const parsed = parseJsonSafe<CedulaScanResult>(rawContent);

  return {
    nombre_completo: (parsed.nombre_completo ?? '').trim(),
    cedula: normalizeCedula(parsed.cedula ?? ''),
    codigo_colegio: (parsed.codigo_colegio ?? '').trim(),
    nombre_recinto: (parsed.nombre_recinto ?? '').trim(),
    confianza: parsed.confianza ?? 'media',
  };
}

/**
 * Lee un acta de escrutinio el Día D para el Conteo Rápido.
 */
export async function scanActaWithGroq(actaDataUrl: string): Promise<ActaScanResult> {
  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getGroqApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: getVisionModel(),
      temperature: 0.1,
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Eres un auditor electoral. Lee esta foto de un acta de escrutinio y devuelve ÚNICAMENTE un JSON válido:
{
  "codigo_colegio": "Número de colegio/mesa",
  "votos_propios": 0,
  "votos_otros": { "Partido/Candidato B": 0 },
  "total_votos": 0,
  "observaciones": "Breve nota si hay tachaduras o baja legibilidad"
}`,
            },
            { type: 'image_url', image_url: { url: actaDataUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Vision Acta error (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawContent: string = json?.choices?.[0]?.message?.content ?? '{}';
  const parsed = parseJsonSafe<ActaScanResult>(rawContent);

  return {
    codigo_colegio: String(parsed.codigo_colegio ?? '').trim(),
    votos_propios: Number(parsed.votos_propios ?? 0),
    votos_otros: parsed.votos_otros ?? {},
    total_votos: Number(parsed.total_votos ?? 0),
    observaciones: parsed.observaciones,
  };
}

/**
 * Genera el Resumen Ejecutivo Diario en 3 puntos clave para la Alcaldesa.
 */
export async function generateExecutiveSummary(metricsSnapshot: Record<string, unknown>): Promise<string[]> {
  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getGroqApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: getTextModel(),
      temperature: 0.3,
      max_tokens: 450,
      messages: [
        {
          role: 'system',
          content:
            'Eres un estratega electoral senior. Redacta exactamente 3 puntos clave, concisos y accionables en español sobre dónde enfocar recursos esta semana. Devuelve un JSON: { "puntos": ["...", "...", "..."] }.',
        },
        {
          role: 'user',
          content: `Métricas actuales de la campaña:\n${JSON.stringify(metricsSnapshot, null, 2)}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error('No se pudo generar el resumen inteligente.');
  }

  const json = await res.json();
  const rawContent: string = json?.choices?.[0]?.message?.content ?? '{"puntos":[]}';
  const parsed = parseJsonSafe<{ puntos: string[] }>(rawContent);
  return parsed.puntos?.slice(0, 3) ?? [];
}
