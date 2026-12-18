-- Registro de cada mensaje de WhatsApp que sale del negocio, con su ciclo de vida
-- (enviado, entregado, leído, fallido). Una fila por id de mensaje de Meta (wamid).
create table if not exists public.comunicaciones_log (
  id uuid primary key default gen_random_uuid(),
  id_externo text not null unique,
  canal text not null default 'whatsapp',
  direccion text not null default 'saliente' check (direccion in ('saliente', 'entrante')),
  telefono text,
  cliente_id uuid references public.clientes(id) on delete set null,
  estado text not null default 'enviado' check (estado in ('enviado', 'entregado', 'leido', 'fallido')),
  enviado_en timestamptz,
  entregado_en timestamptz,
  leido_en timestamptz,
  fallido_en timestamptz,
  fallo_codigo integer,
  fallo_detalle text,
  categoria text,
  facturable boolean,
  created_at timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.comunicaciones_log is
  'Ciclo de vida de cada mensaje de WhatsApp saliente según los estados que manda Meta (webhook statuses). Una fila por wamid; solo la usa el API (service role).';

create index if not exists comunicaciones_log_cliente_idx
  on public.comunicaciones_log (cliente_id, created_at desc);
create index if not exists comunicaciones_log_telefono_idx
  on public.comunicaciones_log (telefono, created_at desc);

alter table public.comunicaciones_log enable row level security;

-- Aplica un estado de Meta sin pisar los anteriores: Meta puede mandarlos desordenados.
create or replace function public.registrar_estado_comunicacion(
  p_id_externo text,
  p_telefono text,
  p_estado text,
  p_fecha timestamptz,
  p_fallo_codigo integer default null,
  p_fallo_detalle text default null,
  p_categoria text default null,
  p_facturable boolean default null
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_local text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10);
begin
  insert into public.comunicaciones_log (id_externo, telefono, cliente_id)
  values (
    p_id_externo,
    nullif(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), ''),
    case when length(v_local) = 10
      then (select id from public.clientes where telefono = v_local limit 1)
    end
  )
  on conflict (id_externo) do nothing;

  update public.comunicaciones_log set
    enviado_en = case when p_estado = 'enviado' then coalesce(enviado_en, p_fecha) else enviado_en end,
    entregado_en = case when p_estado = 'entregado' then coalesce(entregado_en, p_fecha) else entregado_en end,
    leido_en = case when p_estado = 'leido' then coalesce(leido_en, p_fecha) else leido_en end,
    fallido_en = case when p_estado = 'fallido' then coalesce(fallido_en, p_fecha) else fallido_en end,
    fallo_codigo = coalesce(fallo_codigo, p_fallo_codigo),
    fallo_detalle = coalesce(fallo_detalle, p_fallo_detalle),
    categoria = coalesce(categoria, p_categoria),
    facturable = coalesce(facturable, p_facturable),
    cliente_id = coalesce(cliente_id,
      case when length(v_local) = 10
        then (select id from public.clientes where telefono = v_local limit 1) end),
    actualizado_en = now()
  where id_externo = p_id_externo;

  update public.comunicaciones_log set
    estado = case
      when leido_en is not null then 'leido'
      when entregado_en is not null then 'entregado'
      when fallido_en is not null then 'fallido'
      else 'enviado'
    end
  where id_externo = p_id_externo;
end;
$$;

revoke all on function public.registrar_estado_comunicacion(text, text, text, timestamptz, integer, text, text, boolean) from public, anon, authenticated;
grant execute on function public.registrar_estado_comunicacion(text, text, text, timestamptz, integer, text, text, boolean) to service_role;
