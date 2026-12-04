-- Correos de domiciliarios con interruptor: el equipo pausa o activa a quién
-- le llegan los avisos de domicilio (y las alertas de stock y puntos) sin
-- borrar el correo. Los avisos van a todos los que estén activos.
--
-- Arranca con el correo que ya estaba en configuracion.correo_domiciliario.

create table if not exists public.correos_domiciliarios (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (char_length(correo) between 3 and 254),
  nombre text check (char_length(nombre) <= 80),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Sin políticas a propósito: solo el API entra, con la service role.
alter table public.correos_domiciliarios enable row level security;

insert into public.correos_domiciliarios (correo)
  select lower(trim(valor)) from public.configuracion
  where clave = 'correo_domiciliario' and coalesce(trim(valor), '') <> ''
on conflict (correo) do nothing;
