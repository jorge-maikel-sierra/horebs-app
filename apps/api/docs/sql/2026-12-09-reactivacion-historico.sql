-- Reactivación de los clientes del sitio viejo (WooCommerce) que no han vuelto.
-- Aditivo: columnas de entrega en envios_plantilla, una tabla nueva con la
-- lista de reactivación y tres claves de configuración. Arranca apagado.

-- Lo que Meta avisa de cada plantilla enviada (webhook `statuses`).
alter table public.envios_plantilla
  add column if not exists mensaje_id text,
  add column if not exists entregado_en timestamptz,
  add column if not exists leido_en timestamptz,
  add column if not exists fallo_codigo integer,
  add column if not exists fallo_detalle text;
create index if not exists envios_plantilla_mensaje_id_idx
  on public.envios_plantilla (mensaje_id) where mensaje_id is not null;

create table if not exists public.reactivacion_historico (
  -- wa_id: 57 + 10 dígitos.
  telefono text primary key,
  nombre text,
  pedidos_historicos integer not null,
  ultimo_pedido_historico timestamptz,
  -- 1: 3+ pedidos y el último en 12 meses; 2: 3+ pedidos; 3: 2 pedidos; 4: 1 pedido.
  prioridad smallint not null,
  estado text not null default 'pendiente' check (estado in (
    'pendiente', 'enviado', 'respondio', 'pidio', 'leyo_sin_responder',
    'no_leyo', 'numero_invalido', 'no_entregado', 'baja', 'ya_volvio', 'error'
  )),
  enviado_en timestamptz,
  actualizado_en timestamptz,
  pedido_id uuid references public.pedidos(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index if not exists reactivacion_historico_cola_idx
  on public.reactivacion_historico (estado, prioridad, ultimo_pedido_historico desc);
alter table public.reactivacion_historico enable row level security;

-- Clientes del histórico con celular colombiano que no tienen pedidos en el sistema nuevo.
insert into public.reactivacion_historico
  (telefono, nombre, pedidos_historicos, ultimo_pedido_historico, prioridad)
select
  h.telefono,
  max(h.nombre),
  count(hp.id)::int,
  max(hp.creado_en),
  case
    when count(hp.id) >= 3 and max(hp.creado_en) > now() - interval '12 months' then 1
    when count(hp.id) >= 3 then 2
    when count(hp.id) = 2 then 3
    else 4
  end
from (
  select id, nullif(trim(nombre), '') as nombre,
    '57' || right(regexp_replace(coalesce(telefono, ''), '\D', '', 'g'), 10) as telefono
  from public.historico_clientes
) h
join public.historico_pedidos hp on hp.historico_cliente_id = h.id
where h.telefono ~ '^573\d{9}$'
  and right(h.telefono, 10) not in (
    select right(regexp_replace(coalesce(c.telefono, ''), '\D', '', 'g'), 10)
    from public.pedidos p join public.clientes c on c.id = p.cliente_id
  )
group by h.telefono
on conflict (telefono) do nothing;

insert into public.configuracion (clave, valor) values
  ('reactivacion_activa', 'false'),
  ('reactivacion_max_dia', '50'),
  ('reactivacion_dias_sin_respuesta', '7')
on conflict (clave) do nothing;
