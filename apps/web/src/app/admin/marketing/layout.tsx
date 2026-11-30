import type { ReactNode } from 'react';
import RequireRol from '@/components/RequireRol';
import { EsqueletoEjecutivo } from '@/components/marketing/Esqueletos';
import NavMarketing from '@/components/marketing/NavMarketing';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRol
      roles={['admin']}
      mientrasCarga={
        <div className="lienzo @container min-h-screen p-4 sm:p-6 lg:p-8">
          <EsqueletoEjecutivo />
        </div>
      }
    >
      <NavMarketing />
      {children}
    </RequireRol>
  );
}
