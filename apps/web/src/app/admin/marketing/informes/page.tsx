import { Suspense } from 'react';
import InformesVista from '@/components/informes/InformesVista';
import SkeletonInforme from '@/components/informes/SkeletonInforme';
import TransicionMarketing from '@/components/marketing/TransicionMarketing';

export default function InformesPage() {
  return (
    <TransicionMarketing>
      {/* useSearchParams necesita un límite de Suspense para el prerender. */}
      <Suspense fallback={<SkeletonInforme />}>
        <InformesVista />
      </Suspense>
    </TransicionMarketing>
  );
}
