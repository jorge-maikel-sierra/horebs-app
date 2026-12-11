import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import EstacionPos from '@/components/pos/estacion/EstacionPos';

export const metadata: Metadata = { title: 'POS · demostración', robots: { index: false, follow: false } };
// Lee el entorno en cada petición: en producción esta ruta no existe.
export const dynamic = 'force-dynamic';

/**
 * Vista de demostración del POS para revisarlo desde el celular sin iniciar
 * sesión. Usa una copia del catálogo y no llama al API ni guarda nada. Solo
 * existe en previews y en desarrollo.
 */
export default function PosDemoPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <EstacionPos demo />;
}
