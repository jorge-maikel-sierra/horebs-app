-- Rol "domiciliario": ve en el panel solo los domicilios que le asignaron.
-- Solo agrega: no toca a quienes ya tienen acceso ni los pedidos existentes.
alter table public.perfiles_staff
  drop constraint if exists perfiles_staff_rol_check,
  add constraint perfiles_staff_rol_check
    check (rol in ('admin', 'empleado', 'mesero', 'domiciliario'));

-- `pedidos.domiciliario` es el nombre escrito: dos personas pueden llamarse
-- igual, y con eso no se puede decidir quién ve la dirección de un cliente.
alter table public.pedidos
  add column if not exists domiciliario_id uuid
    references public.correos_domiciliarios (id) on delete set null;

create index if not exists pedidos_domiciliario_id_idx
  on public.pedidos (domiciliario_id, created_at desc)
  where domiciliario_id is not null;
