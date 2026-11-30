import { Suspense } from 'react';
import ResumenMarketingVista from '@/components/marketing/ResumenMarketingVista';
import SkeletonInforme from '@/components/informes/SkeletonInforme';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function MarketingPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<SkeletonInforme />}>
        <ResumenMarketingVista />
      </Suspense>
    </TransicionMarketing>
  );
}
