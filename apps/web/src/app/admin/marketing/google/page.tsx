import { Suspense } from 'react';
import GoogleAdsVista from '@/components/google-ads/GoogleAdsVista';
import SkeletonInforme from '@/components/informes/SkeletonInforme';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function GoogleAdsPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<SkeletonInforme />}>
        <GoogleAdsVista />
      </Suspense>
    </TransicionMarketing>
  );
}
