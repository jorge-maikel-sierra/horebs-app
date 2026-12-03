# Bot de Messenger: diagnóstico y plan de actualizaciones (28 nov 2026)

## Qué se revisó

- Las 40 conversaciones de Messenger del 18 al 27 nov 2026 (`conversaciones_bot`, `mensajes_conversacion`).
- La conversación del 27 nov, de 55 mensajes. Es la conversación `309f7873` y el pedido `#be4d6afb`.
- Los logs de Railway de esa noche.
- El código de `apps/api/src/mensajeria`.

**Números del periodo:**

- 40 conversaciones, todas o casi todas llegaron desde anuncios.
- 25 conversaciones se quedaron en 2 a 4 mensajes: el cliente hizo una pregunta y no siguió.
- 3 pedidos salieron por Messenger.
- 1 de esos 3 pedidos se creó sin dirección ni nombre (`"No especificado"`).

## La conversación del 27 nov, paso a paso

| Hora | Qué pasó | Causa (verificada) |
|---|---|---|
| 18:49 | Alguien del equipo escribió "Que duda tienes?" y el bot se pausó (log `el bot se pausa`). | — |
| 19:27 | El bot volvió a contestar. La conversación figura hoy como `estado=bot`. | Alguien la devolvió al bot entre las 18:49 y las 19:27, probablemente desde el panel. No quedó registro de quién lo hizo. |
| 19:27 | La clienta pidió "mitad jamón y queso y mitad hawaiana" de 40 mil. El bot cotizó **$60.000**. El precio correcto era $45.000. | El modelo llamó a `cotizar_pizza_mitad_y_mitad` con **Horebs Especial** en lugar de Hawaiana (log). El modelo luego inventó "la Hawaiana suele tener otro precio". |
| 19:29 | La clienta mandó su nombre y su dirección ("…calle 44 bis 7-72 por el callejón **donde está** la palabra Riohacha"). El bot contestó con la dirección del local. | `respuestas-fijas.ts`: la regla `ubicacion` tiene `donde (…\|es)` sin `\b` al final, así que "donde **es**tá" coincide. |
| 19:30 | La clienta dio el teléfono dos veces y escribió "A ese el q t di". El bot lo pidió tres veces. | El checkout pide el teléfono pero no mira el número que la clienta ya escribió, y no entiende "ese mismo". |
| 19:31 | El pedido se creó con **nombre y dirección "No especificado"**. Salió así a cocina. | El modelo rellenó los datos con "No especificado". `RELLENO_DEL_MODELO` (`datos-pedido-bot.ts`) no detecta "especificado", y la dirección no pasa por ese filtro. |
| 20:12 | Horno, en camino y entregado llegaron en 4 segundos, junto con la petición de reseña. | El equipo marcó los tres estados seguidos. Cada cambio manda su aviso. |
| 20:13 | "¿Ya salió??": el bot pidió otra vez nombre y dirección. | El modelo llamó a `consultar_pedido` (resultado: "entregado") e ignoró la respuesta. El modelo conserva el contexto del pedido anterior. |
| 20:14 | El bot armó un **pedido nuevo duplicado** (2 pizzas, $85.000) y luego una tercera pizza en el carrito. | `calcular_pedido` suma lo escrito al carrito guardado (`calculo-pedido-bot.service.ts`, `lineasDelCarrito` + `agregarItemEscrito`). Cada vez que recalcula, duplica. |
| 20:15 | "¿No son 45 mil???": el bot respondió "¿Para cuándo lo quieres?". | Dentro del checkout, una pregunta de la clienta se trata como respuesta al paso. No hay salida a "corregir" ni un freno de bucle. |

## Lo mismo en otras conversaciones

- **26 nov (`11d95cb8`):** "Dirección | Carrera 20 14D 18 | Coquivacoa" recibió como respuesta la dirección del local. Es la misma regla `ubicacion`.
- **26 nov (`11d95cb8`):** el cliente escribió "Listo" a la pregunta "¿algo más?". El bot lo tomó como despedida ("¡Con gusto! Aquí estoy…") y el pedido se perdió hasta que entró una persona.
- **23 nov (`4ea815e1`):** el cliente escribió "no" a "¿agregar algo más?" y el bot respondió con un genérico "¿En qué te podemos ayudar?".
- **26 nov:** el modelo ofreció el tamaño "Familiar", que no existe.
- **19 nov:** una persona del equipo preguntó el barrio. El cliente respondió "En la loma riohacha" y el bot contestó que "En la Loma" es "un excelente lugar ubicado en la Carrera 7…". El bot contestó a pesar de que ya había intervenido una persona.
- **Imágenes:** después del pedido, el cliente manda una foto, que puede ser un comprobante o una ubicación. El bot contesta "solo puedo leer texto".

## Plan

### Fase 1: dinero y pedidos (urgente)

1. **No crear un pedido con datos de relleno.**
   - Ampliar `RELLENO_DEL_MODELO` con `especificad`, `ninguno`, `por confirmar`, `sin direcci` y `no aplica`, y aplicarlo también a la dirección.
   - Agregar un guard final en `checkout-pedido.service.ts`: si falta el nombre o la dirección real de un domicilio, se pregunta en vez de crear el pedido.
   - Tests con "No especificado" y "[No proporcionado]".
2. **Que recalcular no duplique el carrito.**
   - Lo escrito en `calcular_pedido` **reemplaza** lo que escribió el modelo antes. El carrito del catálogo, que se toca con botones, sigue sumando.
   - Opción: guardar en cada ítem su origen (`catalogo` o `escrito`).
   - Test: dos `calcular_pedido` seguidos con la misma pizza dan 1 pizza.
3. **Cerrar la sesión del modelo al crear el pedido.**
   - `gemini_interaction_id: null` en `limpiar()` tras crear el pedido, para que el modelo no "siga" un pedido que ya existe.
4. **Que la mitad y mitad no cambie de sabor.**
   - El texto de `cotizar_pizza_mitad_y_mitad` va al cliente tal cual, como ya pasa con el resumen de `calcular_pedido`: "mitad Jamón y Queso y mitad Horebs Especial: $60.000". Así el error se ve y se corrige.
   - Si un sabor no aparece en el último mensaje del cliente, la herramienta lo rechaza.

### Fase 2: que entienda la conversación

5. **Dirección del cliente frente a "¿dónde están?"**
   - Agregar `\b` al final de la regla `ubicacion`.
   - No responder `ubicacion` cuando el texto trae forma de dirección (`calle`, `carrera`, `cra`, `kra`, `#`, `\d+-\d+`, `barrio`) ni cuando hay un checkout en curso.
   - Tests con los dos mensajes reales.
6. **Teléfono ya escrito.**
   - Al pedir el teléfono, buscar un número de 10 dígitos en los últimos mensajes del cliente.
   - Aceptar "ese", "el mismo" y "el que te di".
7. **Preguntas dentro del checkout.**
   - Si el cliente pregunta ("?", "no son", "cuánto") en un paso con botones, se responde con el resumen actual más los botones **Corregir pedido** y **Hablar con una persona**.
   - Si el mismo paso se pregunta 2 veces sin avance, el bot deriva a una persona.
8. **"Listo", "no" y "sí" según el contexto.**
   - El corte rápido de `gracias` aplica solo si no hay carrito ni checkout abierto.
   - Con un pedido en curso, "listo" y "no" equivalen a "seguir pedido".
9. **"¿Ya salió?" o "¿cuánto falta?"**
   - Respuesta fija con el estado real del último pedido, sin pasar por el modelo.
10. **Imagen con un pedido abierto o reciente.**
    - Si el pago es por transferencia, se guarda como comprobante, igual que en WhatsApp. Si no, se avisa al equipo.

### Fase 3: equipo y operación

11. **Pausa cuando el equipo interviene.**
    - Registrar quién devuelve la conversación al bot y cuándo.
    - En el panel, advertir "una persona respondió hace X min" antes de devolverla.
    - Revisar por qué el 19 nov el bot contestó después de una persona.
12. **Avisos de estado en ráfaga.**
    - Si "entregado" llega menos de 10 min después de "en camino", el aviso y la petición de reseña se mandan diferidos, o no se mandan.
13. **Alucinaciones del modelo.**
    - En el prompt: tamaños solo Personal, Mediana y Grande, y nunca describir lugares ni barrios.
    - Medir si `gemini-3.5-flash-lite` alcanza en Messenger o si conviene un modelo mayor solo para ese canal. La contrapartida es el costo.
14. **Embudo.**
    - 25 de 40 conversaciones mueren tras la primera pregunta del anuncio.
    - Medir el toque de los 30 min ("¿Te animas con la Horebs Especial?", 27 envíos) contra los pedidos, antes de cambiarlo.

## Orden sugerido

1. Fase 1 en un PR (puntos 1 a 4), fuera del horario del local.
2. Fase 2 en un PR por punto.
3. Fase 3 cuando el dueño decida los puntos 11 y 12.

## Estado (3 dic 2026)

- **Fase 1:** en `main` desde el commit `b01e117`.
- **Fase 2 (puntos 5 a 10):** hecha.
  - 5: la regla `ubicacion` lleva `\b` y no responde a un mensaje con forma de dirección (`tieneFormaDeDireccion`) ni con un pedido abierto.
  - 6: antes de pedir el teléfono se busca en los últimos 10 mensajes del cliente; "ese", "el mismo" y "el que te di" lo buscan en todo el chat (`telefono-escrito.ts`).
  - 7: una duda del valor dentro del checkout recibe el resumen real con **Corregir pedido** y **Una persona**; la segunda duda en el mismo paso pasa a una persona (`pedido-abierto.ts`, `PedidoAbiertoService`).
  - 8: con carrito o checkout abierto, "listo" y "no" siguen el pedido y "sí" agrega otro.
  - 9: "¿ya salió?" contesta con el estado real del último pedido de la conversación; si figura entregado o cancelado, pasa a una persona (`estado-pedido-cliente.ts`).
  - 10: en Messenger e Instagram, una foto con un pedido abierto o de esa noche pasa al equipo. Un comprobante de transferencia ya se guardaba.
- **Fase 3:**
  - 11: el cambio de estado desde el panel deja en el log quién lo hizo (PR #4), y "Devolver al bot" avisa si una persona le respondió al cliente en las últimas 2 horas. El caso del 19 nov ya estaba resuelto: la pausa al escribir desde el panel o desde Meta llegó el 23 nov.
  - 12: decisión del dueño (3 dic 2026): si cambian varios estados en menos de 2 minutos, solo se avisa el último (`ultimo-por-clave.ts`). Cada aviso sale 2 minutos después del cambio.
  - 13: el prompt ya prohibía "Familiar" y nombrar barrios; se agregó no comentar el barrio o la dirección del cliente. Falta medir si conviene otro modelo para Messenger.
  - 14: pendiente, es una medición del embudo y del toque de los 30 min.
