import { TextoWhatsapp } from './formato-whatsapp';
import { IconBot, IconPersona } from './iconos';
import MedioMensaje from './MedioMensaje';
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
    'rounded-bl-md border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50',
  bot: 'rounded-br-md border border-brand-navy/15 bg-brand-navy/[0.07] text-zinc-900 dark:border-sky-900/70 dark:bg-sky-950/70 dark:text-zinc-50',
  equipo:
    'rounded-br-md border border-brand-orange/30 bg-brand-orange/20 text-zinc-900 dark:text-zinc-50',
  tu: 'rounded-br-md bg-brand-orange text-zinc-950',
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
        <span className="mb-1 inline-flex items-center gap-1 px-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-600 uppercase dark:text-zinc-400">
          {quien === 'bot' ? (
            <IconBot className="h-3 w-3" />
          ) : (
            <IconPersona className="h-3 w-3" />
          )}
          {ETIQUETA_AUTOR[quien]}
        </span>
      )}
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 sm:max-w-[75%] ${ESTILO_BURBUJA[quien]}`}
      >
        <MedioMensaje mensaje={m} />
        {textoVisible(m) && <TextoWhatsapp texto={textoVisible(m)} />}
        <time
          dateTime={m.created_at}
          className="mt-0.5 block text-right font-mono text-[10px] opacity-70"
        >
          {formatearHora(m.created_at)}
        </time>
      </div>
    </div>
  );
}
