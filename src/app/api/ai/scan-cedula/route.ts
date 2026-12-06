import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAuth } from '@/lib/auth/session';
import { scanCedulaWithGroq } from '@/lib/ai/groq-vision';

const scanSchema = z.object({
  frontImage: z.string().min(20, 'Falta la foto del frente de la cédula'),
  backImage: z.string().optional(),
});

/**
 * Escaneo de cédula en memoria con Groq Vision.
 * PRIVACIDAD: Las imágenes nunca se guardan en disco ni en Storage;
 * se procesan en memoria y se descartan al responder.
 */
export async function POST(request: Request) {
  const auth = await getApiAuth(['alcaldesa', 'regidor', 'coordinador', 'dirigente']);
  if (!auth) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = scanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Imágenes inválidas' },
        { status: 400 }
      );
    }

    const result = await scanCedulaWithGroq(parsed.data.frontImage, parsed.data.backImage);
    return NextResponse.json(result);
  } catch (err) {
    console.error('Error escaneando cédula:', err);
    return NextResponse.json(
      { error: 'No se pudo leer la cédula. Verifica la iluminación o ingresa los datos manualmente.' },
      { status: 500 }
    );
  }
}
