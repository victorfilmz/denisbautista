/**
 * Verificador previo a entrega al cliente final.
 * Uso: node --env-file=.env.local scripts/verify-production.mjs
 */
import { createClient } from '@supabase/supabase-js';

const required = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'GROQ_API_KEY',
  'APP_SESSION_SECRET',
];

let hasError = false;
console.log('=== 1. Verificando variables de entorno ===');
for (const key of required) {
  const val = process.env[key] || '';
  if (!val || /tu-|tu_|cambia-esto/i.test(val)) {
    console.error(`  [ERROR] ${key} falta o tiene valor de ejemplo.`);
    hasError = true;
  } else {
    console.log(`  [OK]    ${key}`);
  }
}

if (hasError) {
  console.error('\nCompleta las variables faltantes en .env.local y vuelve a ejecutar este script.');
  process.exit(1);
}

console.log('\n=== 2. Verificando conexión a Supabase y tablas ===');
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

for (const table of ['profiles', 'votantes', 'candidatos_publicos', 'eventos_campana']) {
  const { error } = await admin.from(table).select('id').limit(1);
  if (error) {
    console.error(`  [ERROR] Tabla "${table}": ${error.message}`);
    hasError = true;
  } else {
    console.log(`  [OK]    Tabla "${table}" accesible`);
  }
}

console.log('\n=== 3. Verificando cuenta maestra (Denis Bautista) ===');
const { data: alcaldesa } = await admin
  .from('profiles')
  .select('full_name, cedula, role, is_active')
  .eq('cedula', '001-1155891-2')
  .single();

if (!alcaldesa) {
  console.error('  [PENDIENTE] Ejecuta: node --env-file=.env.local scripts/create-alcaldesa.mjs');
  hasError = true;
} else {
  console.log(`  [OK]    ${alcaldesa.full_name} (${alcaldesa.cedula}) · Rol: ${alcaldesa.role} · Activa: ${alcaldesa.is_active}`);
}

console.log('\n=== 4. Verificando Groq API ===');
try {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
  });
  if (res.ok) console.log('  [OK]    Groq API conectada');
  else {
    console.error(`  [ERROR] Groq API devolvió HTTP ${res.status}`);
    hasError = true;
  }
} catch (err) {
  console.error('  [ERROR] No se pudo conectar a Groq API:', err.message);
  hasError = true;
}

if (hasError) {
  process.exit(1);
}
console.log('\n✓ TODO LISTO PARA ENTREGAR AL CLIENTE FINAL.');
