import { TextoWhatsapp } from './formato-whatsapp';
import { IconBot, IconPersona } from './iconos';
import MedioMensaje from './MedioMensaje';
import Palomitas from './Palomitas';
import type { Mensaje } from './tipos';
import { formatearHora, textoVisible } from './utilidades';

function autor(m: Mensaje, usuarioId: string | null) {
  if (m.direccion === 'entrante') return 'cliente' as const;
  if (m.direccion === 'saliente_bot') return 'bot' as const;
  return m.autor_usuario_id === usuarioId ? ('tu' as const) : ('equipo' as const);
}

const ETIQUETA_AUTOR = { bot: 'Bot', tu: 'Tú', equipo: 'Equipo' } as const;

const ESTILO_BURBUJA = {
  cliente:
    'rounded-bl-md text-tinta bg-superficie',
  bot: 'rounded-br-md bg-relleno text-tinta',
  equipo:
    'rounded-br-md bg-acento-suave text-tinta',
  tu: 'rounded-br-md bg-marca-mar text-sobre-mar',
} as const;

export default function Burbuja({
  m,
  usuarioId,
  inicioDeRacha,
}: {
  m: Mensaje;
  usuarioId: string | null;
  inicioDeRacha: boolean;
}) {
  const quien = autor(m, usuarioId);
  const propio = quien !== 'cliente';
  return (
    <div
      className={`flex flex-col ${propio ? 'items-end' : 'items-start'} ${
        inicioDeRacha ? 'mt-3' : 'mt-0.5'
      }`}
    >
      {inicioDeRacha && propio && (
        <span className="mb-1 inline-flex items-center gap-1 px-1 text-nota text-tinta-2">
          {quien === 'bot' ? (
            <IconBot className="h-3 w-3" />
          ) : (
            <IconPersona className="h-3 w-3" />
          )}
          {ETIQUETA_AUTOR[quien]}
        </span>
      )}
      <div
        className={`min-w-0 max-w-[85%] [overflow-wrap:anywhere] rounded-tarjeta px-3.5 py-2 sm:max-w-[75%] ${ESTILO_BURBUJA[quien]}`}
      >
        <MedioMensaje mensaje={m} />
        {textoVisible(m) && <TextoWhatsapp texto={textoVisible(m)} />}
        <time
          dateTime={m.created_at}
          className="mt-0.5 flex items-center justify-end gap-1 text-nota opacity-80"
        >
          {formatearHora(m.created_at)}
          {propio && m.entrega && <Palomitas entrega={m.entrega} />}
        </time>
      </div>
    </div>
  );
}
