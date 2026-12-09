# Sistema de Logística y Estructura Electoral (PRM)

Plataforma privada PWA de organización piramidal (5 niveles), escaneo inteligente de cédulas en memoria con **Groq Vision**, control de duplicados sin fuga de información, verificación Call Center, portal público de candidatos, check-in de eventos con QR y operativo completo del **Día D** (Evolution API WhatsApp, transporte y Conteo Rápido de actas).

## Arquitectura y Stack
- **Next.js 16 (App Router, Standalone) + TypeScript + Tailwind CSS**
- **Supabase (PostgreSQL + Row Level Security + Auth 2FA + Storage)**
- **Groq Vision API** (lectura de cédula en memoria y actas de escrutinio + Resumen Ejecutivo IA)
- **Evolution API** (WhatsApp masivo Día D + bienvenida automática)
- **Dexie.js (IndexedDB) + Service Worker** (captura offline en sectores sin señal)
- **Docker + Caddy** (HTTPS automático con Let's Encrypt en VPS)

## Despliegue en Producción (VPS)

### 1. Base de Datos (Supabase)
Ejecuta en orden en el SQL Editor de Supabase:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_candidatos_publicos.sql`
3. `supabase/migrations/003_eventos_geo_fidelizacion.sql`
4. `supabase/migrations/004_login_por_cedula.sql`
5. `supabase/migrations/005_saas_superadmin.sql`
6. `supabase/migrations/006_fix_duplicados_rpc.sql`
7. `supabase/migrations/007_superadmin_policy.sql`
8. `supabase/seed_inicial.sql`

Luego crea el bucket privado **`actas-escrutinio`** en Supabase Storage.

### 2. Variables de Entorno

Copia `.env.example` a `.env.local` y completa tus claves reales de Supabase, Groq, Evolution API y tu dominio (`APP_DOMAIN`). El archivo `.env.example` está versionado; `.env.local` queda ignorado por git.

### 3. Crear Cuenta Maestra (Nivel 1 — Alcaldesa)
```bash
node --env-file=.env.local scripts/create-alcaldesa.mjs
```

### 4. Levantar con Docker + HTTPS Automático
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### Verificación de Salud
- `GET /api/health` → `{ "status": "ok" }`
- `/login` → Acceso por **Cédula + PIN** (sesión única) o **Correo + 2FA**
- `/candidatos` → Portal público PRM para simpatizantes
