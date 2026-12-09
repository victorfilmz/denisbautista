import type { NextConfig } from 'next';

// La CSP debe permitir el origen real de Supabase (en local es
// http://127.0.0.1:54321; en producción es el proyecto). Si se fija solo
// https://*.supabase.co, el flujo de login se rompe en desarrollo.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321').origin;
  } catch {
    return 'http://localhost:54321';
  }
})();

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
                    {
                      key: 'Content-Security-Policy',
                      value:
                        `default-src 'self'; img-src 'self' data: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' ${supabaseOrigin} https://*.supabase.co https://*.evolutionapi.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`,
                    },
                    {
                      key: 'Permissions-Policy',
                      value: 'camera=(self), geolocation=(self), microphone=()',
                    },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
