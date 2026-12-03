-- Ingredientes de cada producto, para la pantalla de cocina (/admin/cocina).
-- Carga inicial tomada solo de lo que ya dicen las descripciones del menú:
-- lo que no dice nada (Pizza Italiana, Panzerotti, bebidas, adicionales)
-- queda vacío hasta que el dueño lo confirme.

alter table public.productos
  add column if not exists ingredientes text[] not null default '{}';

update public.productos set ingredientes = v.ingredientes
from (values
  ('Pizza Margarita', array['salsa de tomate','queso mozzarella','albahaca fresca']),
  ('Pizza de Jamón y Queso', array['jamón','queso']),
  ('Pizza Vegetariana', array['maíz','champiñón','cebolla','pimentón']),
  ('Pizza Tres Carnes', array['salchicha','pepperoni','tocino','salsa de tomate','queso']),
  ('Pizza Ranchera', array['salchicha ranchera']),
  ('Pizza Cuatro Estaciones', array['jamón','champiñones','aceitunas','pimientos','alcachofas']),
  ('Pizza Horebs Especial', array['jamón','salchicha ranchera','pepperoni','salami','tocineta','cebolla blanca','pimentón verde','piña caramelizada']),
  ('Pizza Pollo Champiñón', array['pollo','champiñones','salsa de tomate','queso']),
  ('Pizza Hawaiana', array['jamón','piña','queso']),
  ('Pizza Jamón Maíz', array['jamón','maíz']),
  ('Pizza Jamón Pollo', array['jamón','pollo']),
  ('Pizza Pepperoni', array['pepperoni']),
  ('Pizza Borde de Queso', array['queso extra en el borde']),
  ('Combo Personal', array['jamón','queso'])
) as v(nombre, ingredientes)
where productos.nombre = v.nombre;
