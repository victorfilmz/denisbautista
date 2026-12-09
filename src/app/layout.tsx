import type { Metadata, Viewport } from 'next';
import './globals.css';
import { RegisterServiceWorker } from '@/components/RegisterServiceWorker';

export const metadata: Metadata = {
  title: 'Sistema de Logística y Estructura Electoral',
  description:
    'Plataforma privada de organización piramidal, escaneo inteligente y movilización para el Día D.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#0052A5',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased bg-[#041A3B] text-white">
          {children}
          <RegisterServiceWorker />
        </body>
    </html>
  );
}
