-- Zonas de domicilio: grupos de barrios cercanos de Riohacha. La caja usa la
-- zona de cada pedido para juntar los que puede llevar un mismo domiciliario.
-- Aprobado por el dueño el 14 dic 2026. Solo agrega: no toca datos existentes.

create table if not exists public.zonas_domicilio (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (char_length(nombre) between 1 and 60),
  -- Barrios que incluye la zona; sirven para detectarla en la dirección escrita.
  barrios text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Sin políticas a propósito: solo el API entra, con la service role.
alter table public.zonas_domicilio enable row level security;

-- La zona que la caja (o la detección por barrio) le dio al pedido.
alter table public.pedidos
  add column if not exists zona_id uuid references public.zonas_domicilio (id) on delete set null;
