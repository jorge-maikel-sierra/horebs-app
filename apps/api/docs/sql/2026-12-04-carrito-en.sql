-- Primera vez que el chat tuvo algo en el carrito: el paso "carrito" del
-- tablero semanal por anuncio. `carrito_pendiente` no sirve para eso porque
-- se borra al cerrar el pedido o al derivar el chat.
alter table public.conversaciones_bot
  add column if not exists carrito_en timestamptz;

-- Histórico: el primer carrito del catálogo de WhatsApp que quedó escrito en
-- el chat, o el primer pedido del chat (no se pide sin carrito), o el carrito
-- que sigue abierto hoy. Lo de Messenger antes de hoy solo queda por pedido.
update public.conversaciones_bot c
set carrito_en = h.primero
from (
  select c2.id, least(
    (select min(m.created_at) from public.mensajes_conversacion m
      where m.conversacion_id = c2.id and m.direccion = 'entrante'
        and m.texto like 'Envié mi carrito del catálogo:%'),
    (select min(p.created_at) from public.pedidos p where p.conversacion_id = c2.id),
    case when c2.carrito_pendiente is not null or c2.checkout is not null
      then c2.ultima_interaccion end
  ) as primero
  from public.conversaciones_bot c2
) h
where h.id = c.id and c.carrito_en is null and h.primero is not null;
