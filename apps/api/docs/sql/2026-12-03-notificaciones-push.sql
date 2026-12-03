-- Notificaciones push del panel. Sin políticas de RLS: solo el API (service
-- role) lee y escribe; la clave privada nunca sale del servidor.
create table if not exists public.push_claves (
  id smallint primary key default 1 check (id = 1),
  publica text not null,
  privada text not null,
  created_at timestamptz not null default now()
);
alter table public.push_claves enable row level security;

create table if not exists public.push_suscripciones (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  usuario_id uuid not null references public.perfiles_staff (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.push_suscripciones enable row level security;
