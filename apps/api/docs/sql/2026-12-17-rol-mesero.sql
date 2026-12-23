-- Rol "mesero": toma los pedidos de las mesas y nada más. Lo que puede hacer
-- lo decide el API con @Roles; aquí solo se admite el valor.
-- Solo amplía la lista: no toca a quienes ya tienen acceso.
alter table public.perfiles_staff
  drop constraint if exists perfiles_staff_rol_check,
  add constraint perfiles_staff_rol_check
    check (rol in ('admin', 'empleado', 'mesero'));
