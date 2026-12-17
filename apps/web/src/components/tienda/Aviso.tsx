import type { ReactNode, Ref } from 'react';
import Icono, { type NombreIcono } from './Icono';

const TONOS = {
  aviso: { icono: 'reloj', fondo: 'bg-aviso-suave', texto: 'text-aviso' },
  exito: { icono: 'check', fondo: 'bg-exito-suave', texto: 'text-exito' },
  peligro: { icono: 'alerta', fondo: 'bg-peligro-suave', texto: 'text-peligro' },
} as const satisfies Record<string, { icono: NombreIcono; fondo: string; texto: string }>;

export default function Aviso({
  tono,
  titulo,
  children,
  ref,
}: {
  tono: keyof typeof TONOS;
  titulo?: string;
  children?: ReactNode;
  /** Para llevar el foco al aviso cuando aparece lejos de donde se tocó. */
  ref?: Ref<HTMLDivElement>;
}) {
  const { icono, fondo, texto } = TONOS[tono];
  return (
    <div
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      role={tono === 'peligro' ? 'alert' : 'status'}
      className={`sin-foco flex items-start gap-3 rounded-control px-4 py-3 ${fondo}`}
    >
      <span className={`mt-px ${texto}`}>
        <Icono nombre={icono} />
      </span>
      <div className="min-w-0">
        {titulo && <p className="text-titular">{titulo}</p>}
        {children && <p className="text-apoyo">{children}</p>}
      </div>
    </div>
  );
}
