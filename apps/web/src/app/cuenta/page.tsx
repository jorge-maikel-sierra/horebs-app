'use client';

import Acceso from '@/components/cuenta/Acceso';
import Perfil from '@/components/cuenta/Perfil';
import Pagina from '@/components/tienda/Pagina';
import { useSession } from '@/lib/use-session';

export default function CuentaPage() {
  const { cargando, session } = useSession();

  if (cargando) {
    return (
      <Pagina ancho="angosta">
        <p role="status" className="sr-only">
          Cargando tu cuenta
        </p>
        <div className="esqueleto h-9 w-40 rounded-control" />
        <div className="esqueleto mt-5 h-96 rounded-tarjeta" />
      </Pagina>
    );
  }

  return session ? <Perfil key={session.user.id} user={session.user} /> : <Acceso />;
}
