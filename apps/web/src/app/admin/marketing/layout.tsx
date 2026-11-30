import type { ReactNode } from 'react';
import RequireRol from '@/components/RequireRol';
import NavMarketing from '@/components/marketing/NavMarketing';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRol roles={['admin']}>
      <NavMarketing />
      {children}
    </RequireRol>
  );
}
