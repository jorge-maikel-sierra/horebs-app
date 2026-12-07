-- Mensajes de marketing de Messenger (Marketing Messages API de Meta): el
-- cliente acepta recibir ofertas tocando el botón que el bot le manda tras
-- su pedido, y Meta devuelve un token por persona. Con ese token se le puede
-- escribir fuera de la ventana de 24 h (la recompra por costumbre lo usa).
--
-- estado: pendiente (se le pidió y no ha aceptado), activa (aceptó o vino de
-- un anuncio de clic a Messenger) o detenida (pidió no recibir más).
-- solicitada_en: Meta deja pedirlo una vez por semana por persona.
--
-- Arranca apagado: se enciende con configuracion.messenger_marketing_activo.

create table if not exists public.suscripciones_messenger (
  id uuid primary key default gen_random_uuid(),
  psid text not null unique,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'activa', 'detenida')),
  token text,
  token_expira timestamptz,
  solicitada_en timestamptz,
  ultimo_envio timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists suscripciones_messenger_activas_idx
  on public.suscripciones_messenger (estado)
  where estado = 'activa';

-- Sin políticas a propósito: solo el API entra, con la service role.
alter table public.suscripciones_messenger enable row level security;

insert into public.configuracion (clave, valor)
values ('messenger_marketing_activo', 'false')
on conflict (clave) do nothing;
