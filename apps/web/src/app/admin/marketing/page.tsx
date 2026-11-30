import { Suspense } from 'react';
import ResumenMarketingVista from '@/components/marketing/ResumenMarketingVista';
import { EsqueletoEjecutivo } from '@/components/marketing/Esqueletos';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function MarketingPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<EsqueletoEjecutivo />}>
        <ResumenMarketingVista />
      </Suspense>
    </TransicionMarketing>
  );
}
