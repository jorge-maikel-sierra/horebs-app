-- Seguimiento tipo WhatsApp: archivos del chat y respuestas rápidas.
--
-- 1) mensajes_conversacion guarda qué archivo mandó el cliente. media_tipo se
--    conserva cuando la limpieza borra el archivo (media_path pasa a null),
--    para que el panel diga "ya no está disponible".
-- 2) Bucket privado `chat-media`: solo el API (service role); el panel abre
--    cada archivo con una URL firmada.
-- 3) respuestas_rapidas: textos que el equipo inserta con "/" en el panel.

alter table public.mensajes_conversacion
  add column if not exists media_tipo text
    check (media_tipo in ('imagen', 'audio', 'video', 'documento', 'sticker')),
  add column if not exists media_path text,
  add column if not exists media_mime text;

create index if not exists mensajes_conversacion_media_idx
  on public.mensajes_conversacion (created_at)
  where media_path is not null;

insert into storage.buckets (id, name, public)
  values ('chat-media', 'chat-media', false)
  on conflict (id) do nothing;

create table if not exists public.respuestas_rapidas (
  id uuid primary key default gen_random_uuid(),
  atajo text not null unique check (atajo ~ '^[a-z0-9_-]{1,30}$'),
  texto text not null check (char_length(texto) between 1 and 4096),
  created_at timestamptz not null default now()
);

-- Sin políticas a propósito: solo el API entra, con la service role.
alter table public.respuestas_rapidas enable row level security;

insert into public.respuestas_rapidas (atajo, texto) values
  ('catalogo', '¡Hola! 🍕 Aquí puedes ver nuestro catálogo con precios y fotos: https://pizzeriahorebs.shop/catalogo'),
  ('direccion', 'Estamos en la Carrera 7 # 17B - 66, al sur de Riohacha, La Guajira 📍'),
  ('horario', 'Atendemos de lunes a domingo, de 4:00 p.m. a 11:00 p.m. 🕓'),
  ('transferencia', 'Puedes transferir a Banco Nu, llave 1118843420. Cuando lo hagas, mándanos el comprobante por aquí 🙌')
on conflict (atajo) do nothing;
