'use client';

import { useEstadoLocal, type EstadoLocal } from '@/lib/estado-local';
import { NEGOCIO } from '@/lib/negocio';
import Icono from './Icono';

const horaTexto = (hora: number) => `${hora - 12}:00 p. m.`;

export const TEXTO_ESTADO: Record<EstadoLocal, string> = {
  abierto: `Abierto hasta las ${horaTexto(NEGOCIO.horaCierre)}`,
  antes: `Abrimos hoy a las ${horaTexto(NEGOCIO.horaApertura)}`,
  despues: `Abrimos mañana a las ${horaTexto(NEGOCIO.horaApertura)}`,
};

export default function EstadoTienda({ sobreMar = false }: { sobreMar?: boolean }) {
  const estado = useEstadoLocal();
  const abierto = estado === 'abierto';
  const color = abierto ? 'text-exito' : 'text-aviso';
  return (
    <p className={`flex items-center gap-1.5 text-apoyo ${sobreMar ? 'text-marca-sol' : color}`}>
      <Icono nombre={abierto ? 'check' : 'reloj'} tamano={18} />
      {estado ? TEXTO_ESTADO[estado] : NEGOCIO.horario}
    </p>
  );
}
