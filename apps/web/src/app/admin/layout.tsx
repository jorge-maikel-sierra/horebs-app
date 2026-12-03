'use client';

import type { ReactNode } from 'react';
import RequireRol from '@/components/RequireRol';
import AvisosChat from '@/components/AvisosChat';
import AdminSidebar from '@/components/AdminSidebar';
import GuardModulo from '@/components/GuardModulo';
import { ModulosProvider } from '@/lib/use-modulos';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Solo en el panel: permite instalarlo en la pantalla de inicio (iOS lo exige para push). */}
      <link rel="manifest" href="/admin.webmanifest" />
      <link rel="apple-touch-icon" href="/logo-horebs.png" />
      <RequireRol roles={['admin', 'empleado']}>
        <ModulosProvider>
          <div className="flex min-h-screen flex-col lg:flex-row">
            <AdminSidebar />
            <div className="min-w-0 flex-1 pb-12">
              <AvisosChat />
              <GuardModulo>{children}</GuardModulo>
            </div>
          </div>
        </ModulosProvider>
      </RequireRol>
    </>
  );
}
