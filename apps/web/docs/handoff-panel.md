# Handoff: panel de administración

Todo `/admin` usa los tokens del sitio del cliente (`globals.css`), dentro de `[data-panel]`.

## Menú

Sale de `src/lib/admin-navegacion.ts` y sigue el trabajo, no los módulos del código:

1. **Turno:** inicio, punto de venta, pedidos, cocina, domicilios, mesas, caja.
2. **Clientes:** mensajes y reseñas (chats, reseñas de Google, comentarios de Instagram), clientes.
3. **Negocio:** informes, catálogo, inventario, nómina, marketing, blog.
4. **Ajustes:** usuarios, configuración.

En computador es una barra lateral. En teléfono y tableta, cuatro pestañas abajo y el resto en "Más". Un número rojo significa que alguien espera; uno gris solo informa. `soloAdmin` y `modulo` deciden quién ve cada entrada.

## Mesero y domiciliario

Son roles limitados: solo ven las entradas que los nombran en `limitados`. Cualquier otra ruta los devuelve a su inicio (`GuardRuta`), así que una página nueva les queda cerrada mientras nadie la marque.

El mesero ve Mesas y Pedidos. Sus pantallas están en `components/salon` y solo usan `/admin/salon/pedidos`, `/admin/mesas` y `/admin/modulos`.

El domiciliario ve solo Entregas (`/admin/repartos`, `components/repartos`): los domicilios que le asignaron, con dirección, teléfono, contenido y cobro. Recibe una notificación por cada uno.

## Reglas

- Cada página empieza con `<EncabezadoPagina>`: un `h1` y, si hace falta, una acción principal.
- Una sola acción roja (`BOTON_PRINCIPAL`) por pantalla. Avanzar un pedido usa `BOTON_AVANZAR` (tinta) y cobrar, `BOTON_COBRAR` (amarillo). Borrar o quitar usa `BOTON_PELIGRO` y pide confirmación.
- Niveles: pastillas para el primer nivel, los filtros y los períodos; texto subrayado para las pestañas internas (`PestanasInforme`).
- Las cifras relacionadas van juntas en una tarjeta (`<Cifras>`), no en una tarjeta por número.
- Listas en vez de tarjetas repetidas cuando los elementos se comparan entre sí.
- Tarjetas planas sobre `bg-fondo`. La sombra es solo para lo que flota.
- Los diálogos usan `ModalBase` (hoja en teléfono) o `ModalConfirmar`.
- Una cuadrícula que puede llevar contenido ancho lleva `grid-cols-1` de base; sin eso, la página se desborda en teléfono.
- Los colores de las gráficas son fijos y llevan su versión `dark:`; nunca se mezclan con `text-tinta`, que cambia con el tema. Sobre un azul claro fijo va `text-sobre-sol`.

## Qué revisar antes de subir un cambio

320, 390, 768 y 1280 px, claro y oscuro, roles empleado, mesero y domiciliario, y el módulo apagado.
