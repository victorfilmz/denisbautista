/**
 * Script para crear la cuenta maestra de Nivel 1 (Alcaldesa / Dueña del Programa)
 * en Supabase Auth + tabla `profiles`.
 *
 * Uso:
 *   node --env-file=.env.local scripts/create-alcaldesa.mjs
 */
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes('tu-proyecto')) {
  console.error('Error: Configura NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env.local');
  process.exit(1);
}

const ALCALDESA_PASSWORD = process.env.ALCALDESA_PASSWORD;
const ALCALDESA_PIN = process.env.ALCALDESA_PIN;

if (!ALCALDESA_PASSWORD || !ALCALDESA_PIN) {
  console.error('Error: define ALCALDESA_PASSWORD y ALCALDESA_PIN en .env.local (sin valores por defecto).');
  process.exit(1);
}

const ALCALDESA = {
  full_name: 'Denis Bautista',
  cedula: '001-1155891-2',
  email: process.env.ALCALDESA_EMAIL || 'denis.bautista@prm-campana.do',
  password: ALCALDESA_PASSWORD,
  pin: ALCALDESA_PIN,
};

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email: ALCALDESA.email,
    password: ALCALDESA.password,
    email_confirm: true,
  });

  if (authErr || !created.user) {
    console.error('Error creando usuario en Auth:', authErr?.message);
    process.exit(1);
  }

  const pinHash = await bcrypt.hash(ALCALDESA.pin, 10);

  const { error: profileErr } = await admin.from('profiles').upsert({
    id: created.user.id,
    role: 'alcaldesa',
    full_name: ALCALDESA.full_name,
    cedula: ALCALDESA.cedula,
    phone: null,
    email: ALCALDESA.email,
    meta_votantes: 15000,
    pin_hash: pinHash,
    is_active: true,
  });

  if (profileErr) {
    console.error('Error creando perfil:', profileErr.message);
    process.exit(1);
  }

  console.log('✓ Cuenta maestra de Alcaldesa creada exitosamente:');
  console.log(`  Nombre : ${ALCALDESA.full_name}`);
  console.log(`  Cédula : ${ALCALDESA.cedula}`);
  console.log(`  Correo : ${ALCALDESA.email}`);
  console.log('  (Recuerda cambiar la contraseña/PIN por uno privado y activar 2FA)');
}

main();
