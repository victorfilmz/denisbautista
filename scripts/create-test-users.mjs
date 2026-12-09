import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function profileIdByCedula(cedula) {
  const { data, error } = await admin
    .from('profiles')
    .select('id')
    .eq('cedula', cedula)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

async function ensureUser({
  email,
  password,
  cedula,
  full_name,
  role,
  parent_id = null,
  pin = '123456',
  meta_votantes = 100,
}) {
  let id = await profileIdByCedula(cedula);
  if (id) return id;

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  let userId = created?.user?.id;
  if (error || !userId) {
    const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existing = users?.users.find((u) => u.email === email);
    if (!existing) throw new Error(`No se pudo crear ${email}: ${error?.message ?? 'usuario inexistente'}`);
    userId = existing.id;
  }

  const { error: pe } = await admin.from('profiles').insert({
    id: userId,
    role,
    full_name,
    cedula,
    email,
    phone: null,
    parent_id,
    meta_votantes,
    pin_hash: await bcrypt.hash(pin, 10),
    is_active: true,
  });
  if (pe) throw pe;
  return userId;
}

const alcaldesaId = await profileIdByCedula('001-1155891-2');
if (!alcaldesaId) throw new Error('No existe la alcaldesa. Ejecuta scripts/create-alcaldesa.mjs primero.');

const dirigenteA = await ensureUser({
  email: 'dirigente.a@test.local',
  password: 'DirigenteA2026!',
  cedula: '001-1000001-1',
  full_name: 'Dirigente de Prueba A',
  role: 'dirigente',
  parent_id: alcaldesaId,
  pin: '123456',
});

const dirigenteB = await ensureUser({
  email: 'dirigente.b@test.local',
  password: 'DirigenteB2026!',
  cedula: '001-1000002-2',
  full_name: 'Dirigente de Prueba B',
  role: 'dirigente',
  parent_id: alcaldesaId,
  pin: '654321',
});

const coordinador = await ensureUser({
  email: 'coordinador.a@test.local',
  password: 'CoordinadorA2026!',
  cedula: '001-2000001-1',
  full_name: 'Coordinador de Prueba',
  role: 'coordinador',
  parent_id: alcaldesaId,
  pin: '111111',
});

const chofer = await ensureUser({
  email: 'chofer.a@test.local',
  password: 'ChoferA2026!',
  cedula: '001-3000001-1',
  full_name: 'Chofer de Prueba',
  role: 'chofer',
  parent_id: alcaldesaId,
  pin: '112233',
});

const eventoId = '11111111-1111-4111-8111-111111111111';
const { error: eventError } = await admin.from('eventos_campana').upsert(
  {
    id: eventoId,
    titulo: 'Evento de Prueba Día D',
    tipo: 'reunion',
    lugar: 'Localidad de Prueba',
    fecha: new Date().toISOString(),
    codigo_qr: 'TEST001',
    activo: true,
    creado_por: alcaldesaId,
  },
  { onConflict: 'codigo_qr' }
);
if (eventError) throw eventError;

console.log(JSON.stringify({
  ok: true,
  alcaldesa: '001-1155891-2',
  dirigenteA: { id: dirigenteA.id, cedula: '001-1000001-1', pin: '123456', email: 'dirigente.a@test.local' },
  dirigenteB: { id: dirigenteB.id, cedula: '001-1000002-2', pin: '654321', email: 'dirigente.b@test.local' },
  coordinador: { id: coordinador.id, cedula: '001-2000001-1', pin: '111111', email: 'coordinador.a@test.local' },
  chofer: { id: chofer.id, cedula: '001-3000001-1', pin: '112233', email: 'chofer.a@test.local' },
  evento: { codigo_qr: 'TEST001', id: eventoId },
}, null, 2));