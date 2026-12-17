'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import RequireRol from '@/components/RequireRol';
import AvisosChat from '@/components/AvisosChat';
import AdminSidebar from '@/components/AdminSidebar';
import GuardModulo from '@/components/GuardModulo';
import { ModulosProvider } from '@/lib/use-modulos';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // El POS ocupa la pantalla entera: sin scroll de página, el cobro siempre a la vista.
  const pantallaCompleta = pathname === '/admin/pos';
  // Vender es una tarea seguida: en teléfono la barra inferior es del carrito.
  const sinBarra = pantallaCompleta || pathname === '/admin/pos/clasico';
  return (
    <div
      data-panel
      data-sin-barra={sinBarra || undefined}
      className="font-sistema text-tinta"
    >
      {/* Solo en el panel: permite instalarlo en la pantalla de inicio (iOS lo exige para push). */}
      <link rel="manifest" href="/admin.webmanifest" />
      <RequireRol roles={['admin', 'empleado']}>
        <ModulosProvider>
          <div className="flex min-h-dvh flex-col lg:flex-row">
            <AdminSidebar sinBarra={sinBarra} />
            <div
              className={
                pantallaCompleta
                  ? 'flex h-[calc(100dvh-61px)] min-w-0 flex-1 flex-col overflow-hidden lg:h-dvh'
                  : 'flex min-w-0 flex-1 flex-col pb-(--barra-inferior)'
              }
            >
              {!sinBarra && <AvisosChat />}
              <div
                className={
                  pantallaCompleta
                    ? 'flex min-h-0 flex-1 flex-col'
                    : 'flex flex-1 flex-col'
                }
              >
                <GuardModulo>{children}</GuardModulo>
              </div>
            </div>
          </div>
        </ModulosProvider>
      </RequireRol>
    </div>
  );
}
