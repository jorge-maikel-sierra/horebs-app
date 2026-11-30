import { Suspense } from 'react';
import CampanasVista from '@/components/campanas/CampanasVista';
import { EsqueletoTarjetas } from '@/components/marketing/Esqueletos';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function CampanasPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<div className="@container p-4 sm:p-6 lg:p-8">
          <EsqueletoTarjetas />
        </div>}>
        <CampanasVista />
      </Suspense>
    </TransicionMarketing>
  );
}
