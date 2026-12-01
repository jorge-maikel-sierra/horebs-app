-- Envío automático de plantillas de WhatsApp (reseña, día 10, 30 y 60, viernes y fechas especiales).
-- Aditivo: dos tablas nuevas y dos claves de configuración. El envío arranca apagado.

create table if not exists public.envios_plantilla (
  id uuid primary key default gen_random_uuid(),
  -- Evita repetir el mismo envío: resena:<cliente>, dia10:<pedido>, viernes:<fecha>:<cliente>...
  clave text not null unique,
  plantilla text not null,
  telefono text not null,
  cliente_id uuid references public.clientes(id) on delete set null,
  estado text not null default 'reservado' check (estado in ('reservado', 'enviado', 'error')),
  error text,
  enviado_en timestamptz not null default now()
);
create index if not exists envios_plantilla_telefono_idx
  on public.envios_plantilla (telefono, enviado_en desc);
alter table public.envios_plantilla enable row level security;

-- Quien toca "No recibir más mensajes" no vuelve a recibir plantillas.
create table if not exists public.contactos_sin_promociones (
  telefono text primary key,
  motivo text,
  creado_en timestamptz not null default now()
);
alter table public.contactos_sin_promociones enable row level security;

insert into public.configuracion (clave, valor) values
  ('plantillas_whatsapp_activas', 'false'),
  ('plantillas_whatsapp_audiencia', 'bot'),
  ('plantillas_whatsapp_max_dia', '200')
on conflict (clave) do nothing;
