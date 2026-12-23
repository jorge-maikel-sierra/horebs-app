# Handoff: sitio del cliente

Todo lo que ve el cliente (inicio, menú, carrito, checkout, pedido, cuenta, blog, contacto y legales) usa un solo sistema. El panel (`/admin`) usa los mismos tokens; sus reglas están en `handoff-panel.md`.

## Reglas

- **Contenedor:** cada página va dentro de `<Pagina>` (`components/tienda/Pagina.tsx`), que pone `data-tienda`, el ancho (`amplia`, `lectura`, `angosta`) y los márgenes.
- **Tokens por función** (`globals.css`): `bg-superficie`, `text-tinta`, `text-tinta-2`, `bg-relleno`, `bg-accion`, `text-acento-tinta`. Cambian solos con el tema, sin `dark:`.
- **Una acción roja por pantalla** (`BOTON_PRINCIPAL`). Lo demás es `BOTON_SECUNDARIO` o `BOTON_TEXTO` (`tienda/estilos.ts`).
- **Precios en `text-tinta`**, nunca en rojo.
- **Texto de 13 px o más** y área táctil de 44 px o más; la acción principal mide 50 px.
- **Sombra y vidrio solo en lo que flota:** encabezado, barra de pedido y hoja de producto. Las tarjetas son planas.
- **Sin movimiento decorativo.** Lo que se mueve responde a un toque y respeta `prefers-reduced-motion`.

## Inicio (`src/app/page.tsx`)

| # | Sección | Componente | Notas |
|---|---|---|---|
| 1 | Portada | `inicio/Portada` | Foto, si está abierto, "Arma tu pedido" y "Pedir por WhatsApp" |
| 2 | Lo que más piden | `tienda/TarjetaProducto` | Primero las anclas (Especial y Hawaiana) y después los más vendidos. Se agrega sin salir del inicio |
| 3 | ¿Qué tamaño pido? | `inicio/Tamanos` | Discos a escala, porciones y precio desde, del catálogo |
| 4 | Cómo te llega | `inicio/ComoFunciona` | Domicilio, retiro y pagos, desde `NEGOCIO` |
| 5 | Lo que dicen los clientes | `inicio/Opiniones` | Reseñas de Google de 4 y 5 estrellas. Sin reseñas quedan los enlaces |
| 6 | Preguntas frecuentes | `inicio/Preguntas` + `lib/faqs.ts` | 5 visibles; las demás siguen en el DOM para el JSON-LD |
| — | Barra de pedido | `inicio/BarraInicio` | Solo en teléfono y cuando la portada ya no se ve |

Si el API no responde, desaparecen los productos y los precios, y la página sigue funcionando.

## Pedido (`src/app/pedido/[id]/page.tsx`)

- `pendiente`: la acción roja es "Confirmar por WhatsApp".
- `confirmado` a `entregado`: se ven los pasos (`tienda/EstadoPedido`). El retiro no tiene "En camino".
- `cancelado`: solo el resumen, sin pasos ni datos para transferir.

## Voz

Se trata de "tú", con frases cortas y sin emojis. "Crocante", no "crujiente": es la palabra de los clientes (`docs/investigacion/2026-10-resenas-google.md`).
