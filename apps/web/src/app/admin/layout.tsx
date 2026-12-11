'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import RequireRol from '@/components/RequireRol';
import AvisosChat from '@/components/AvisosChat';
import AdminSidebar from '@/components/AdminSidebar';
import GuardModulo from '@/components/GuardModulo';
import { ModulosProvider } from '@/lib/use-modulos';

export default function AdminLayout({ children }: { children: ReactNode }) {
  // El POS ocupa la pantalla entera: sin scroll de página, el cobro siempre a la vista.
  const pantallaCompleta = usePathname() === '/admin/pos';
  return (
    <>
      {/* Solo en el panel: permite instalarlo en la pantalla de inicio (iOS lo exige para push). */}
      <link rel="manifest" href="/admin.webmanifest" />
      <RequireRol roles={['admin', 'empleado']}>
        <ModulosProvider>
          <div className="flex min-h-screen flex-col lg:flex-row">
            <AdminSidebar />
            <div
              className={
                pantallaCompleta
                  ? 'flex h-[calc(100dvh-3.5rem)] min-w-0 flex-1 flex-col overflow-hidden lg:h-dvh'
                  : 'flex min-w-0 flex-1 flex-col'
              }
            >
              <AvisosChat />
              <div
                className={
                  pantallaCompleta ? 'min-h-0 flex-1' : 'flex flex-1 flex-col'
                }
              >
                <GuardModulo>{children}</GuardModulo>
              </div>
            </div>
          </div>
        </ModulosProvider>
      </RequireRol>
    </>
  );
}
