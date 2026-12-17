'use client';

import { useEstadoLocal, type EstadoLocal } from '@/lib/estado-local';
import { NEGOCIO } from '@/lib/negocio';
import Icono from './Icono';

const horaTexto = (hora: number) => `${hora - 12}:00 p. m.`;

const TEXTOS: Record<EstadoLocal, string> = {
  abierto: `Abierto hasta las ${horaTexto(NEGOCIO.horaCierre)}`,
  antes: `Abrimos hoy a las ${horaTexto(NEGOCIO.horaApertura)}`,
  despues: `Abrimos mañana a las ${horaTexto(NEGOCIO.horaApertura)}`,
};

export default function EstadoTienda() {
  const estado = useEstadoLocal();
  const abierto = estado === 'abierto';
  return (
    <p className={`flex items-center gap-1.5 text-apoyo ${abierto ? 'text-exito' : 'text-aviso'}`}>
      <Icono nombre={abierto ? 'check' : 'reloj'} tamano={18} />
      {estado ? TEXTOS[estado] : NEGOCIO.horario}
    </p>
  );
}
