'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { IconBarra, IconSalir } from '@/components/admin-iconos';
import ModalBase from '@/components/ModalBase';
import ModalConfirmar from '@/components/ModalConfirmar';
import AvisoPedidoNuevo from '@/components/navegacion/AvisoPedidoNuevo';
import BarraInferior from '@/components/navegacion/BarraInferior';
import BotonSonido from '@/components/navegacion/BotonSonido';
import MenuPanel from '@/components/navegacion/MenuPanel';
import ThemeToggle from '@/components/ThemeToggle';
import Icono from '@/components/tienda/Icono';
import TituloBarraMovil from '@/components/TituloBarraMovil';
import { inicioDe, itemActivo } from '@/lib/admin-navegacion';
import { quitarPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { useAlertasAdmin } from '@/lib/use-alertas-admin';
import { ETIQUETA_ROL, useRol } from '@/lib/use-rol';

const CLAVE_COLAPSADO = 'horebs-admin-sidebar-colapsado';
const REDONDO =
  'presionable grid size-11 shrink-0 place-items-center rounded-full text-tinta-2 hover:bg-relleno lg:size-10';
const FILA =
  'presionable flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left text-apoyo text-tinta hover:bg-relleno';

export default function AdminSidebar({ sinBarra = false }: { sinBarra?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, rol, permisos } = useRol();
  const alertas = useAlertasAdmin();
  const [masAbierto, setMasAbierto] = useState(false);
  const [confirmandoSalir, setConfirmandoSalir] = useState(false);
  // El menú solo se monta ya en cliente (RequireRol no pinta hijos hasta
  // resolver la sesión), así que leer localStorage al inicializar no desfasa
  // la hidratación ni obliga a un setState dentro de un efecto.
  const [colapsado, setColapsado] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_COLAPSADO) === '1';
    } catch {
      return false;
    }
  });

  const correo = session?.user.email ?? '';
  const nombreRol = rol ? ETIQUETA_ROL[rol] : '';

  // El interruptor es de los avisos de pedidos y chats, que no son de los demás roles.
  const conSonido = rol === 'admin' || rol === 'empleado';
  const volver = pathname.startsWith('/admin/mesas/') ? '/admin/mesas' : inicioDe(rol);

  function alternarColapsado() {
    const siguiente = !colapsado;
    setColapsado(siguiente);
    try {
      localStorage.setItem(CLAVE_COLAPSADO, siguiente ? '1' : '0');
    } catch {
      // Sin localStorage la preferencia dura hasta recargar.
    }
  }

  async function cerrarSesion() {
    await quitarPush();
    await supabase.auth.signOut();
    router.push('/');
  }

  return (
    <>
      <AvisoPedidoNuevo aviso={alertas.pedidoNuevo} />

      <div className="sticky top-0 z-20 flex h-[61px] shrink-0 items-center justify-between gap-2 border-b border-linea bg-superficie px-4 lg:hidden print:hidden">
        <div className="flex min-w-0 items-center">
          {sinBarra && (
            <Link
              href={volver}
              aria-label={volver === '/admin' ? 'Volver a Inicio' : 'Volver a Mesas'}
              className={`${REDONDO} -ml-3`}
            >
              <Icono nombre="atras" />
            </Link>
          )}
          <TituloBarraMovil key={pathname} titulo={itemActivo(pathname)?.label ?? 'Panel'} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div id="barra-movil-estado" className="flex items-center empty:hidden" />
          {conSonido && <BotonSonido className={`${REDONDO} -mr-2`} />}
        </div>
      </div>

      {!sinBarra && (
        <BarraInferior
          pathname={pathname}
          rol={rol}
          permisos={permisos}
          alertas={alertas}
          masAbierto={masAbierto}
          onMas={() => setMasAbierto(true)}
        />
      )}

      <aside
        className={`hidden shrink-0 flex-col border-r border-linea bg-superficie print:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh ${
          colapsado ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <div
          className={`flex shrink-0 items-center gap-2 px-3 pt-4 pb-3 ${
            colapsado ? 'flex-col' : 'justify-between'
          }`}
        >
          <Link
            href={inicioDe(rol)}
            aria-label="Pizzería Horebs, ir a Inicio"
            className="flex min-w-0 items-center gap-2 rounded-control px-1"
          >
            <Image
              src="/logo-horebs.png"
              alt=""
              width={40}
              height={40}
              className="size-9 object-contain"
              priority
            />
            {!colapsado && <span className="truncate text-titular">Horebs</span>}
          </Link>
          <button
            type="button"
            onClick={alternarColapsado}
            aria-label={colapsado ? 'Ampliar el menú' : 'Encoger el menú'}
            title={colapsado ? 'Ampliar el menú' : 'Encoger el menú'}
            className={REDONDO}
          >
            <IconBarra tamano={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <MenuPanel pathname={pathname} rol={rol} permisos={permisos} alertas={alertas} colapsado={colapsado} />
        </div>

        <div className="shrink-0 border-t border-linea p-3">
          {!colapsado && (
            <div className="min-w-0 px-3 pb-1">
              <p className="truncate text-nota text-tinta">{correo}</p>
              <p className="text-nota text-tinta-2">{nombreRol}</p>
            </div>
          )}
          <div className={`flex ${colapsado ? 'flex-col items-center' : 'justify-between px-1'}`}>
            {conSonido && <BotonSonido className={REDONDO} />}
            <ThemeToggle className={REDONDO} />
            <Link href="/" aria-label="Ver el sitio" title="Ver el sitio" className={REDONDO}>
              <Icono nombre="tienda" tamano={20} />
            </Link>
            <button
              type="button"
              onClick={() => setConfirmandoSalir(true)}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className={REDONDO}
            >
              <IconSalir tamano={20} />
            </button>
          </div>
        </div>
      </aside>

      {masAbierto && (
        <ModalBase
          titulo="Menú"
          subtitulo={`${correo} · ${nombreRol}`}
          onCerrar={() => setMasAbierto(false)}
        >
          <MenuPanel
            pathname={pathname}
            rol={rol}
            permisos={permisos}
            alertas={alertas}
            onIr={() => setMasAbierto(false)}
          />
          <div className="mt-4 border-t border-linea pt-4">
            <ThemeToggle conTexto className={FILA} />
            <Link href="/" className={FILA}>
              <Icono nombre="tienda" tamano={20} />
              Ver el sitio
            </Link>
            <button
              type="button"
              onClick={() => {
                setMasAbierto(false);
                setConfirmandoSalir(true);
              }}
              className={FILA}
            >
              <IconSalir tamano={20} />
              Cerrar sesión
            </button>
          </div>
        </ModalBase>
      )}

      {confirmandoSalir && (
        <ModalConfirmar
          titulo="¿Cerrar sesión?"
          descripcion="Sales del panel en este equipo y dejas de recibir sus avisos. Para volver, entras con tu correo y tu contraseña."
          textoConfirmar="Cerrar sesión"
          peligro
          onConfirmar={() => void cerrarSesion()}
          onCancelar={() => setConfirmandoSalir(false)}
        />
      )}
    </>
  );
}
