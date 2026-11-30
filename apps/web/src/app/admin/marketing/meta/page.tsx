import { Suspense } from 'react';
import AnunciosVista from '@/components/anuncios/AnunciosVista';
import SkeletonInforme from '@/components/informes/SkeletonInforme';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function MetaAdsPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<SkeletonInforme />}>
        <AnunciosVista />
      </Suspense>
    </TransicionMarketing>
  );
}
