import { Suspense } from 'react';
import CampanasVista from '@/components/campanas/CampanasVista';
import SkeletonInforme from '@/components/informes/SkeletonInforme';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function CampanasPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<SkeletonInforme />}>
        <CampanasVista />
      </Suspense>
    </TransicionMarketing>
  );
}
