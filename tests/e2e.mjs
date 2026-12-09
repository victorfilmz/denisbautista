import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const run = String(Date.now()).slice(-7);
const cedulaCheckin = `001-${run}-7`;
const cedulaVoterA = `001-${run}-8`;
const cedulaVoterAEx = `001-${run}-6`;
const cedulaVoterB = `001-${run}-9`;
const cedulaSolicitud = `001-${run}-4`;
const cedulaPinTest = `001-${run}-1`;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (usa --env-file=.env.local)');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const anon = createClient(
  SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const results = [];
let failures = 0;

async function test(name, fn) {
  try {
    await fn();
    results.push(`PASS  ${name}`);
    console.log(`✓ ${name}`);
  } catch (error) {
    failures++;
    results.push(`FAIL  ${name}: ${error.message}`);
    console.error(`✗ ${name}: ${error.message}`);
  }
}

const browser = await chromium.launch({ headless: true });

async function newContext() {
  return browser.newContext({
    locale: 'es-DO',
    permissions: ['geolocation'],
    geolocation: { latitude: 18.4861, longitude: -69.7624 },
  });
}

async function login(context, cedula, pin) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.locator('input[type="text"]').first().fill(cedula);
  await page.locator('input[type="password"]').fill(pin);
  await page.getByRole('button', { name: /Ingresar/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30000 });
  await page.waitForLoadState('networkidle');
  return page;
}

const basePayload = {
  cedula: cedulaVoterA,
  nombre_completo: 'Voter Test Nuevo',
  whatsapp: '809-555-0101',
  codigo_colegio: '',
  nombre_recinto: '',
  necesita_transporte: true,
  direccion_recogida: 'Calle Test #1',
  lat: 18.4861,
  lng: -69.7624,
};

try {
  await test('GET /api/health', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
  });

  await test('GET /candidatos muestra la semilla pública', async () => {
    const page = await browser.newPage();
    const res = await page.goto(`${BASE}/candidatos`, { waitUntil: 'networkidle' });
    assert.equal(res.status(), 200);
    await page.getByText('Denis Bautista').first().waitFor({ timeout: 15000 });
    await page.close();
  });

  await test('GET /demo responde', async () => {
    const res = await fetch(`${BASE}/demo`);
    assert.equal(res.status, 200);
  });

  await test('login alcaldesa + dashboard', async () => {
    const context = await newContext();
    const page = await login(context, '001-1155891-2', '202601');
    assert.equal(new URL(page.url()).pathname, '/alcaldesa');
    await page.goto(`${BASE}/alcaldesa`);
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('main').count(), 1);
    await context.close();
  });

  await test('login coordinador + dashboard', async () => {
    const context = await newContext();
    const page = await login(context, '001-2000001-1', '111111');
    assert.equal(new URL(page.url()).pathname, '/coordinador');
    await page.goto(`${BASE}/coordinador`);
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('main').count(), 1);
    await context.close();
  });

  await test('login con PIN incorrecto no autentica', async () => {
    const context = await newContext();
    const page = await context.newPage();
    await page.goto(`${BASE}/login`);
    await page.locator('input[type="text"]').first().fill('001-1155891-2');
    await page.locator('input[type="password"]').fill('000000');
    await page.getByRole('button', { name: /Ingresar/ }).click();
    await page.getByText(/incorrecto/i).first().waitFor({ timeout: 10000 });
    assert.equal(new URL(page.url()).pathname, '/login');
    await context.close();
  });

  await test('check-in público: alta y duplicado', async () => {
    const context = await newContext();
    const page = await context.newPage();
    await page.goto(`${BASE}/eventos/TEST001`);
    await page.locator('form input').nth(0).fill('Checkin UI Test');
    await page.locator('form input').nth(1).fill(cedulaCheckin);
    await page.locator('form input').nth(2).fill('809-555-0102');
    await page.getByRole('button', { name: /Confirmar Asistencia/ }).click();
    await page.getByText(/Asistencia confirmada/).first().waitFor({ timeout: 15000 });

    const dup = await page.request.post(`${BASE}/api/eventos/checkin`, {
      data: {
        evento_id: EVENT_ID,
        cedula: cedulaCheckin,
        nombre_completo: 'Checkin UI Test',
        telefono: '809-555-0102',
      },
    });
    assert.equal(dup.status(), 200);
    const body = await dup.json();
    assert.match(body.message, /ya estaba registrada/i);
    await context.close();
  });

  await test('/solicitar-acceso con GPS crea la solicitud', async () => {
    const context = await newContext();
    const page = await context.newPage();
    await page.goto(`${BASE}/solicitar-acceso`);
    await page.getByPlaceholder('Ej. Juan Carlos Medina').fill('Candidato Test');
    await page.getByPlaceholder('001-1234567-8').fill(`001-${run}-3`);
    await page.locator('select').selectOption('alcalde');
    await page.getByPlaceholder('Ej. Distrito Municipal La Caleta').fill('Distrito Test');
    await page.getByPlaceholder('809-555-0000').fill('809-555-0103');
    await page.getByPlaceholder('PRM').fill('PRM');
    await page.getByRole('button', { name: /Enviar Solicitud/ }).click();
    await page.getByText(/Solicitud enviada/).first().waitFor({ timeout: 20000 });
    await context.close();
  });

  await test('API /api/solicitudes rechaza cédula inválida', async () => {
    const res = await fetch(`${BASE}/api/solicitudes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre_completo: 'Test Validacion',
        cedula: '001-123456-8',
        cargo: 'alcalde',
        demarcacion: 'Distrito Test',
        telefono: '809-555-0104',
        lat: 18.48,
        lng: -69.76,
      }),
    });
    assert.equal(res.status, 400);
  });

  await test('API /api/solicitudes rechaza GPS ausente', async () => {
    const res = await fetch(`${BASE}/api/solicitudes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre_completo: 'Test Sin GPS',
        cedula: '001-1234567-8',
        cargo: 'alcalde',
        demarcacion: 'Distrito Test',
        telefono: '809-555-0104',
      }),
    });
    assert.equal(res.status, 400);
  });

  await test('dirigente A: alta, duplicado propio y asociación sin duplicar para B', async () => {
    const contextA = await newContext();
    const pageA = await login(contextA, '001-1000001-1', '123456');
    await pageA.goto(`${BASE}/dirigente`);

    const first = await pageA.request.post(`${BASE}/api/votantes/register`, { data: basePayload });
    assert.equal(first.status(), 200, await first.text());
    const d1 = await first.json();
    assert.equal(d1.es_nuevo, true);
    assert.equal(d1.es_duplicado, false);

    const second = await pageA.request.post(`${BASE}/api/votantes/register`, { data: basePayload });
    assert.equal(second.status(), 200);
    const d2 = await second.json();
    assert.equal(d2.es_duplicado, true);
    assert.equal(d2.es_nuevo, false);
    assert.equal(d2.votante_id, d1.votante_id);

    const contextB = await newContext();
    const pageB = await login(contextB, '001-1000002-2', '654321');
    const third = await pageB.request.post(`${BASE}/api/votantes/register`, { data: basePayload });
    assert.equal(third.status(), 200, await third.text());
    const d3 = await third.json();
    assert.equal(d3.es_duplicado, false, 'B no debe marcárselo como duplicado: es un dirigente distinto');
    assert.equal(d3.es_nuevo, false, 'El votante ya existía en la campaña');
    assert.match(d3.mensaje, /existía|asoci/i);
    assert.equal(d3.votante_id, d1.votante_id);

    const { data: regs, error } = await admin
      .from('registros_dirigentes')
      .select('id,dirigente_id,es_duplicado,votante_id')
      .eq('votante_id', d1.votante_id);
    assert.equal(error, null);
    assert.equal(regs.length, 2);
    assert.ok(regs.every((r) => r.es_duplicado === false));

    // B registra otro votante; el panel de A no debe verlo (RLS por dirigente).
    const payloadB = { ...basePayload, cedula: cedulaVoterB, nombre_completo: 'Voter Test B' };
    const regB = await pageB.request.post(`${BASE}/api/votantes/register`, { data: payloadB });
    assert.equal(regB.status(), 200);
    assert.equal((await regB.json()).es_nuevo, true);

    // Votante exclusivo de A: B nunca lo registró, así que no debe verlo.
    const payloadA2 = {
      ...basePayload,
      cedula: cedulaVoterAEx,
      nombre_completo: 'Voter Test A Exclusivo',
    };
    const regA2 = await pageA.request.post(`${BASE}/api/votantes/register`, { data: payloadA2 });
    assert.equal(regA2.status(), 200);
    assert.equal((await regA2.json()).es_nuevo, true);

    const pageA2 = await login(contextA, '001-1000001-1', '123456');
    await pageA2.goto(`${BASE}/dirigente`);
    await pageA2.getByText('Voter Test Nuevo').first().waitFor({ timeout: 15000 });
    await pageA2.getByText('Voter Test A Exclusivo').first().waitFor({ timeout: 15000 });
    assert.equal(await pageA2.getByText('Voter Test B').count(), 0);

    const pageB2 = await login(contextB, '001-1000002-2', '654321');
    await pageB2.goto(`${BASE}/dirigente`);
    await pageB2.getByText('Voter Test B').first().waitFor({ timeout: 15000 });
    await pageB2.getByText('Voter Test Nuevo').first().waitFor({ timeout: 15000 });
    assert.equal(await pageB2.getByText('Voter Test A Exclusivo').count(), 0);

    await contextA.close();
    await contextB.close();
  });

  await test('validaciones de registro: cédula y GPS inválidos, y sin auth', async () => {
    const context = await newContext();
    const page = await login(context, '001-1000001-1', '123456');

    const badCedula = await page.request.post(`${BASE}/api/votantes/register`, {
      data: { ...basePayload, cedula: '001-123456-8' },
    });
    assert.equal(badCedula.status(), 400);

    const badLat = await page.request.post(`${BASE}/api/votantes/register`, {
      data: { ...basePayload, lat: 999 },
    });
    assert.equal(badLat.status(), 400);

    const anon = await browser.newContext();
    const anonRes = await anon.request.post(`${BASE}/api/votantes/register`, { data: basePayload });
    assert.equal(anonRes.status(), 401);
    await anon.close();
    await context.close();
  });

  await test('un dirigente no entra al dashboard de coordinador', async () => {
    const context = await newContext();
    const page = await login(context, '001-1000001-1', '123456');
    await page.goto(`${BASE}/coordinador`);
    await page.waitForURL(
      (url) => url.pathname === '/login' && url.searchParams.get('reason') === 'forbidden',
      { timeout: 20000 }
    );
    await context.close();
  });

  await test('API /api/solicitudes rechaza duplicado pendiente', async () => {
    const body = {
      nombre_completo: 'Test Duplicado',
      cedula: cedulaSolicitud,
      cargo: 'alcalde',
      demarcacion: 'Distrito Test',
      telefono: '809-555-0105',
      lat: 18.48,
      lng: -69.76,
    };
    const first = await fetch(`${BASE}/api/solicitudes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(first.status, 200, await first.text());
    const second = await fetch(`${BASE}/api/solicitudes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(second.status, 409);
  });

  await test('PIN login limita intentos por cédula', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      const res = await fetch(`${BASE}/api/auth/pin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula: cedulaPinTest, pin: '000000' }),
      });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
    assert.equal(statuses[5], 429);
  });

  await test('RPC antiguo y rol bajo queda bloqueado', async () => {
    const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
      email: 'chofer.a@test.local',
      password: 'ChoferA2026!',
    });
    assert.equal(signInError, null, `No se pudo entrar como chofer: ${signInError?.message}`);
    const token = signIn.session.access_token;
    const headers = {
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
    const rpc = (payload) =>
      fetch(`${SUPABASE_URL}/rest/v1/rpc/registrar_votante_seguro`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

    const old = await rpc({
      p_cedula: '001-7777777-7',
      p_nombre_completo: 'Old API',
      p_whatsapp: '809-555-0199',
      p_codigo_colegio: '',
      p_nombre_recinto: '',
      p_necesita_transporte: false,
      p_direccion_recogida: null,
    });
    assert.equal(old.status, 400, 'La sobrecarga de 7 argumentos no existe; sin GPS debe rechazar con 400');

    const blocked = await rpc({
      p_cedula: '001-7777778-7',
      p_nombre_completo: 'Chofer no debe registrar',
      p_whatsapp: '809-555-0199',
      p_codigo_colegio: '',
      p_nombre_recinto: '',
      p_necesita_transporte: false,
      p_direccion_recogida: null,
      p_lat: 18.48,
      p_lng: -69.76,
    });
    assert.equal(blocked.status, 400, 'El trigger debe bloquear al chofer');
  });

  await test('service worker registrado y viewport sin zoom bloqueado', async () => {
    const page = await browser.newPage();
    const res = await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    assert.equal(res.status(), 200);
    const sw = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
      ]);
      return Boolean(reg);
    });
    assert.equal(sw, true, 'El service worker no quedó activo');
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    assert.equal(/maximum-scale\s*=\s*1/i.test(viewport), false);
    await page.close();
  });
} finally {
  await browser.close();
}

console.log('\n=== RESUMEN ===');
for (const line of results) console.log(line);
console.log(`\n${results.length - failures}/${results.length} pruebas pasadas`);
process.exit(failures === 0 ? 0 : 1);