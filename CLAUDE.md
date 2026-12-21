# Pizzería Horebs — Guía del proyecto

Guía única del repo: datos de negocio confirmados, estándares de código y
checklists. La leen los agentes que editan código y el revisor automático
(Guardian Angel, `RULES_FILE` en `.gga`).

## Índice

1. [Qué es esto](#1-qué-es-esto)
2. [Decisiones de negocio confirmadas](#2-decisiones-de-negocio-confirmadas)
3. [Estilo visual de marca](#3-estilo-visual-de-marca)
4. [Bibliotecas, frameworks y herramientas](#4-bibliotecas-frameworks-y-herramientas)
5. [Arquitectura y patrones de diseño](#5-arquitectura-y-patrones-de-diseño)
6. [Convenciones de nomenclatura y estilo](#6-convenciones-de-nomenclatura-y-estilo)
7. [Contrato HTTP del API](#7-contrato-http-del-api-rfc-9110-y-rfc-9457)
8. [Reglas de testing](#8-reglas-de-testing)
9. [Frontend (Next.js admin)](#9-frontend-nextjs-admin)
10. [Deploy y verificación](#10-deploy-y-verificación)
11. [Checklists de revisión y Pull Requests](#11-checklists-de-revisión-y-pull-requests)

---

## 1. Qué es esto

Monorepo para reemplazar el sitio actual de WordPress + WooCommerce de
Pizzería Horebs (Riohacha, La Guajira) por un sitio moderno con catálogo,
carrito y checkout en línea.

- `apps/api` — NestJS 11 (REST API), TypeScript, Node 22 LTS en Railway
  (builder Railpack, `engines.node` en `apps/api/package.json`).
- `apps/web` — Next.js 16 App Router, TypeScript, Vercel. Ver
  `apps/web/AGENTS.md` para los cambios de API entre versiones de Next.
- Base de datos: Supabase (Postgres).
- `.env.example` en `apps/api` y `.env.local.example` en `apps/web`: copiar y
  completar con credenciales reales de Supabase antes de correr nada.
- `.mcp.json` registra los conectores MCP de Supabase y Vercel.
- `GET /health` verifica conectividad REAL con Supabase (no solo que el
  servidor arrancó).

## 2. Decisiones de negocio confirmadas

**No inventar otras.** Precios, horarios, dirección y teléfono salen siempre
de `CatalogService` / Supabase / este documento. Si falta un dato, se
pregunta; no se supone un valor razonable.

- El sitio DEBE mantener carrito y checkout en línea — no es solo una vitrina.
- La migración del histórico de WooCommerce (18,723 pedidos, 5,393 clientes)
  se decide DESPUÉS de tener el sitio nuevo funcionando — no es prioridad hoy.
- Horario del negocio: lunes a domingo, 4:00pm–11:00pm.
- Horario del bot de WhatsApp: toma pedidos de 11:00am a 11:00pm; los que
  llegan antes de las 4:00pm son reservas con franja de entrega (cada 30 min
  desde las 4:00pm) — confirmado por el dueño el 27 oct 2026.
- Dirección oficial: Carrera 7 # 17B - 66, Riohacha, La Guajira (confirmada
  por el dueño; es la que va en el PDF del comprobante, en lugar de la del
  RUT). Zona: sur de Riohacha (confirmado oct 2026) — nunca decir "centro".
- Datos fiscales del emisor (RUT, persona natural — se imprimen en el PDF del
  comprobante, que NO es factura electrónica DIAN): NIT `1.118.843.420-7`,
  régimen "No responsable de IVA"; solo se muestra el nombre comercial
  "Pizzería Horebs", no el nombre personal del titular.
- WhatsApp: +57 315 786 1208 (canal de confirmación de pedidos). Lo atiende
  una persona, no el bot (confirmado por el dueño el 23 nov 2026): si la
  visita vino de un anuncio de Google, la web agrega "(lo vi en Google)" al
  mensaje y quien atiende elige "Anuncios de Google" en la caja.
- Número del bot de WhatsApp: +57 320 567 4313 (confirmado por el dueño el
  2 nov 2026). El botón "Volver a la tienda" del link de Bold abre ese chat
  (`ENLACE_WHATSAPP_BOT` en `common/contacto.ts`).
- URL pública del API: `https://api.pizzeriahorebs.shop` (CNAME en Hostinger
  hacia el servicio de Railway; certificado de Railway). **Todo lo que se
  configura afuera apunta a este dominio y nunca a `*.up.railway.app`:** los
  webhooks de Meta (WhatsApp, Messenger, Instagram: `/webhooks/whatsapp`,
  `/webhooks/messenger`, `/webhooks/instagram`), el de Bold (`/webhooks/bold`)
  y `NEXT_PUBLIC_API_URL` en Vercel. Así, si el API se mueve de cuenta o de
  proyecto, solo se cambia el destino del CNAME en Hostinger y no hay que
  tocar Meta, Bold ni el web. El DNS del dominio lo lleva Hostinger, no Vercel.
- Dominio activo: `pizzeriahorebs.shop`. **NUNCA** usar ni enlazar
  `pizzeriahorebs.com` (expiró, ya no es del negocio) — ni en código, ni en
  contenido, ni en ejemplos.
- Productos ancla: **Pizza Horebs Especial** (posicionar como "firma de la
  casa") y **Pizza Hawaiana** — presencia destacada en el catálogo, por
  encima del resto del menú.
- Gastos fijos mensuales (dueño, 18 dic 2026): arriendo $900.000, gas $180.000
  (promedio), luz $700.000 (promedio) e internet del celular $70.000. Viven en `configuracion.gastos_fijos`
  (JSON) y se editan en `/admin/finanzas`; `finanzas/gastos-fijos.ts` trae los
  valores iniciales. La rentabilidad total = utilidad bruta (ventas de
  productos menos costo de insumos) − nómina (días trabajados) − publicidad
  de Meta − gastos fijos (el mes completo si el período arranca el día 1; si
  no, repartidos por los días). Las ventas de Informes incluyen domicilios; la
  rentabilidad parte de las ventas de productos.
- Catálogo actual: 17 productos publicados en el sitio viejo.
- Pago con tarjeta por Bold (Link de pagos): con `BOLD_API_KEY` y
  `BOLD_SECRET_KEY` en Railway, el bot genera un enlace de un solo uso por
  pedido y lo manda en la confirmación; el webhook marca el pedido `pagado`
  (`pedidos.pago_estado`) y avisa al cliente y a la cocina. Sin las llaves, la
  tarjeta solo se registra y el equipo cobra a mano. Las llaves nunca van en
  el repo ni en el chat. La unidad de `expiration_date` del link no está clara
  en la documentación de Bold: no se envía hasta probarla en el sandbox.
- Métodos de pago históricos: ~77% efectivo, ~22% transferencia bancaria,
  <1% tarjeta — priorizar efectivo/transferencia en el checkout; tarjeta es
  opcional y está pendiente de decisión.
- Costo de domicilio: $5.000 (`COSTO_DOMICILIO_DEFAULT` en
  `apps/api/src/common/costos.ts`) — fijo en el checkout web, y valor
  sugerido cuando el POS no especifica un costo manual. El domicilio
  **nunca** es gratis salvo que se decida una promoción puntual explícita.
  Las zonas muy lejanas sí pagan una diferencia, que cotiza el equipo humano
  al completar el pedido: el bot y la web no la calculan (decisión del dueño,
  3 dic 2026; `AVISO_ZONA_LEJANA` en `common/contacto.ts`).
- Tiempo de entrega aproximado: 30 minutos (dueño, 3 dic 2026;
  `TIEMPO_ENTREGA_APROX`).
- Combo Personal: no admite cambios, adicionales ni mitad y mitad (dueño,
  3 dic 2026). Su precio y descripción salen del catálogo.
- Cobertura del domicilio: toda la zona urbana de Riohacha (confirmado por
  el dueño el 20 nov 2026; `COBERTURA_DOMICILIO` en `common/contacto.ts`).
- Tamaños de pizza: Personal = 6 porciones, 24 cm; Mediana = 8 porciones,
  30 cm; Grande = 12 porciones, 40 cm.
- Pizza mitad y mitad: en cualquier tamaño el cliente puede pedir una pizza
  de dos sabores distintos, y siempre se cobra el precio del sabor de mayor
  valor (confirmado 29 oct 2026). El bot lo explica al cliente y deja escrito
  en el pedido qué sabores lleva (herramienta `cotizar_pizza_mitad_y_mitad`,
  `mensajeria/pizza-mitad.ts`).
- Descuento del 20%: solo los miércoles y jueves, hasta las 8:00 p.m. (hora
  de Bogotá); el resto de la semana no hay (confirmado por el dueño, nov
  2026). Es lo que más preguntan los clientes de Messenger e Instagram: el
  bot lo contesta con texto fijo según el día y la hora
  (`mensajeria/respuestas-fijas.ts`), sin pasar por el modelo. Se aplica al
  total solo en los pedidos de Messenger e Instagram y solo sobre el valor de
  las pizzas (personal, mediana o grande): nunca sobre el domicilio, los
  adicionales ni las bebidas (decisión del dueño, nov 2026;
  `common/promocion.ts`). El resumen del bot muestra la línea del descuento y
  el pedido la deja en `notas`; el precio mostrado vale 2 horas. En
  WhatsApp, la web y el POS no se aplica automáticamente.
- Descuento de la oferta de seguimiento por conversación abandonada: 10%
  (`DESCUENTO_OFERTA_PORCENTAJE` en `seguimiento.service.ts`) — se ofrece si
  el cliente no responde tras el recordatorio de las 3 horas.
- Transferencia bancaria: Banco Nu, llave `1118843420` (mismo número que el
  NIT del RUT) — se muestra en la página de confirmación de pedido cuando el
  método de pago es transferencia.
- Programa de fidelidad (puntos): 1 punto por cada $1.000 gastados, cada
  punto vale $50 de descuento, mínimo 100 puntos para canjear, vencen a los
  12 meses de inactividad (sin compras que generen puntos). Configurable
  desde `admin/clientes` (tabla `configuracion`, servicio `PuntosService`).
  Aplica tanto en el checkout web como en el POS. No se migró histórico de
  WooCommerce — todos los clientes arrancaron en 0 puntos.
- `GET /admin/clientes/directorio` sigue viva y `@Deprecada`: el 2026-11-02 se
  retiró por orden del dueño y hubo que restaurarla el mismo día, porque el web
  desplegado (Vercel) todavía la llamaba. Se vuelve a quitar solo cuando el
  bundle de producción de `horebs-web` ya use `/admin/clientes?vista=directorio`.
- Dirección de entrega del bot: solo escrita (calle o carrera, barrio y una
  referencia). El pin de ubicación de WhatsApp se rechaza porque es el GPS del
  teléfono y puede quedar a cuadras de la casa (decisión del dueño, 2 nov 2026).
- Adicionales (el cliente los puede pedir en cualquier momento, se cobran según
  el tamaño de la pizza): Personal $5.000, Mediana $9.000, Grande $12.000.
  Son: borde de queso, jamón, pimentón verde, cebolla blanca, pepperoni,
  ranchera, piña y champiñón (decisión del dueño, 2 nov 2026). Viven en el
  catálogo como la categoría `Adicionales`: un producto "Adicional: <nombre>"
  por adicional, con una variante por tamaño (`mensajeria/adicionales.ts`).
  "Pizza Borde de Queso" es otra pizza, no el adicional.
- Reseñas de Google Business Profile (decisión del dueño, 20 nov 2026): las
  de 4–5★ se responden solas con texto fijo (`resenas/respuestas-resena.ts`,
  sin modelo); las de 1–3★ quedan como borrador y avisan al equipo, que las
  aprueba o edita en `/admin/resenas`. La publicación automática se enciende
  con `RESENAS_PUBLICAR_AUTOMATICO=true` en Railway; sin las credenciales
  `GOOGLE_BUSINESS_*` el módulo queda apagado.
- Rol `mesero` (pedido por el dueño, 17 dic 2026): toma los pedidos de las
  mesas y nada más. Van a cocina a precio de catálogo y quedan por cobrar; la
  caja cobra. No cobra, no descuenta, no cambia precios ni ve teléfonos o
  direcciones. Solo cancela un pedido suyo que la cocina no ha empezado, y con
  la caja cerrada no puede tomar pedidos. Sus rutas son `/admin/salon/pedidos`
  (`admin/salon.service.ts`); `test/rutas.e2e-spec.ts` fija la lista exacta de
  lo que puede abrir: una ruta nueva le queda cerrada salvo que se decida.
- Rol `domiciliario` (pedido por el dueño, 17 dic 2026): ve solo los
  domicilios que le asignaron (`/admin/repartos`, por `pedidos.domiciliario_id`)
  y marca "en camino" y "entregado". No toca el pago: la plata la recibe la
  caja. Se entera por una notificación en el celular; el correo queda solo para
  quien no tiene el rol o no ha activado los avisos
  (`admin/aviso-domicilio.service.ts`). Su cuenta y su fila en
  `correos_domiciliarios` se unen por el correo. Los avisos push generales
  (chats) van solo a admin y empleado.
- Permisos por persona (dueño, 21 dic 2026): el rol base (`admin`, `empleado`,
  `mesero`, `domiciliario`, `cocina`) se afina con ajustes por área
  (`permisos_usuario`, áreas en `auth/areas.ts`): "dar" abre lo que haría un
  empleado en esa área (lo exclusivo del admin sigue cerrado) y "quitar" la
  cierra aunque el rol la tenga. Suspender (`perfiles_staff.activo`) conserva la
  cuenta; quitar el rol la saca del panel. Solo el admin da, quita o suspende;
  nadie se cambia el rol ni se suspende a sí mismo y siempre queda un admin
  activo. Todo cambio queda en `auditoria_permisos` (`GET /admin/auditoria-permisos`).
  El rol `cocina` solo ve `/admin/cocina` y mueve el pedido por
  `PATCH /admin/cocina/pedidos/:id` (sin precios, teléfonos ni direcciones).
  Un controller nuevo del panel se agrega a `AREA_POR_CONTROLADOR`; sin entrada
  solo cuenta su `@Roles`.
- El bot de WhatsApp/Messenger/Instagram nunca inventa precios ni suma
  totales por su cuenta — siempre pasa por una tool que consulta Supabase.

## 3. Estilo visual de marca

- Fotografía de producto: ángulo picado de 45°, luz cálida direccional.
- Entorno: tabla de madera circular rústica sobre mesa de madera oscura.
- Paleta de referencia (validar contra el logo real antes de usarla como
  definitiva): naranja `#FF6B35`, azul profundo `#1A3A52`, amarillo `#FFD93D`.
- Tono de comunicación: cercano, profesional, antojador, directo.

## 4. Bibliotecas, frameworks y herramientas

| Área | Se usa | No se usa / no agregar |
|---|---|---|
| Backend | NestJS 11, TypeScript | — |
| Base de datos | Supabase (Postgres) con `@supabase/supabase-js` crudo | ORM de ningún tipo |
| Validación | Validadores propios en `common/validacion.ts` + pipes (`ValidarBodyPipe`, `UuidPipe`, `LimitePipe`, `FechaPipe`) | `class-validator`, carpeta `dto/` |
| HTTP saliente | `fetch()` nativo | `axios`, `@nestjs/axios` (sin necesidad real) |
| Logs | `Logger` de `@nestjs/common` | winston, pino, `console.log` |
| Config | `ConfigService.get<string>('CLAVE')` | `process.env` directo (salvo `ConfigService` y el bootstrap) |
| Frontend | Next.js 16 App Router, Tailwind con clases de marca | MUI, Chakra u otra librería de componentes pesada |
| Tests | Jest 30 + ts-jest, `supertest` para e2e | — |
| Lint y formato | ESLint (`apps/api/eslint.config.mjs`) + Prettier (solo `apps/api`) | Prettier en `apps/web` (no tiene config) |
| Revisión | Guardian Angel (hook de pre-commit, lee este archivo) | — |
| Despliegue | Railway (`apps/api`), Vercel (`apps/web`, proyecto `horebs-web`) | — |

Un paquete ESM-puro (ej. `@react-pdf/renderer`) en un archivo que compila a
CommonJS se carga con `import()` dinámico dentro de la función que lo
necesita: un `import` estático revienta en runtime con `ERR_REQUIRE_ESM`, no
en el build.

## 5. Arquitectura y patrones de diseño

### Módulo de backend

Cada feature es `carpeta/feature.module.ts` + `feature.controller.ts`
(delgado, solo delega) + `feature.service.ts` (toda la lógica + las
interfaces de entrada/salida declaradas arriba del archivo). Un módulo con
varios subrecursos (`inventario/`, `mensajeria/`, `admin/`) agrupa varios
pares controller/service bajo el mismo módulo en vez de un controller
gigante.

- **Un controller por recurso:** `admin/pedidos-admin.controller.ts`, no un
  `admin.controller.ts` de todo.
- **Compartir entre módulos:** el service se agrega a `exports` de su propio
  `*.module.ts` y el consumidor importa el módulo (no la clase suelta).
  Revisar que no se forme un ciclo de imports.
- **Partir un service de más de 400 líneas:** lo puro (tipos, mappers,
  cálculo, plantillas, prompts, fechas) va a su propio archivo y se testea
  sin Nest. Ejemplos: `admin/calcular-items-venta.ts`,
  `mail/plantilla-domicilio.ts`, `mensajeria/gemini-prompt.ts`,
  `informes/informes-fechas.ts`, `nomina/empleado-cambios.ts`.
- **No se repite un bloque de más de tres líneas:** se extrae
  (`admin/items-stock.ts`).
- **Bootstrap del contrato HTTP:** `src/configurar-app.ts` (CORS, filtro
  global, guard de tipo de contenido e interceptores). Lo usan `main.ts` y el
  e2e del contrato, así no pueden divergir.

### Patrones transversales

- **Trabajo no crítico** (mail, notificaciones) que no debe bloquear la
  respuesta: fire-and-forget. Método `void` que dispara una promesa con su
  propio `.catch()` adentro; el caller nunca hace `await`. Ver
  `MailService.enviarNotificacionDomicilio`.
- **Errores de Supabase:** siempre por `errorDeBase(error)`
  (`common/error-de-base.ts`), que traduce el código de Postgres a 409, 400,
  404 o 503. Nunca relanzar el error crudo.
- **Autorización:** rutas públicas (catálogo, pedidos, webhooks) sin
  `@UseGuards`. Rutas admin: `@UseGuards(RolesGuard)` a nivel de controller +
  `@Roles('admin')` o `@Roles('admin', 'empleado')` por endpoint.
- **Webhooks de Meta:** contrato propio de Meta (200 siempre, verificación
  por GET, firma HMAC sobre el body crudo, por eso `rawBody: true`). No se
  les aplica el contrato REST normal. `POST /webhooks/bold` sigue el mismo
  patrón: firma `x-bold-signature` (HMAC-SHA256 de base64 del body crudo con
  `BOLD_SECRET_KEY`), 403 si no calza y procesamiento idempotente aparte.
  `POST /webhooks/google-ads` (lotes del Google Ads Script) también: firma
  `x-horebs-firma: t=<unix>,v1=<hex>` (HMAC-SHA256 de `"<t>.<body crudo>"`
  con `GOOGLE_ADS_WEBHOOK_SECRETO`, ventana de 5 min), 403 si no calza, 415
  propio (el `ContentTypeGuard` exime `/webhooks/`) y respuesta síncrona 200
  para que el script reintente si falla. Igual excepción para
  `GET /catalogo/feed.csv` y `GET /health`.

### Zona horaria — bug recurrente a vigilar

El negocio opera en `America/Bogota` (UTC-5, sin DST). Cualquier código que
determine "hoy" o agrupe por fecha usando `.toISOString()` o slicing crudo de
UTC va a estar mal durante el horario nocturno (cruza medianoche UTC).

- Backend: `inicioDiaBogota` / `finDiaBogota` de `common/horario.ts`, o el
  offset ya establecido en `informes/informes-fechas.ts`.
- Frontend: `new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' })`.

Esto ya causó bugs reales dos veces (frontend y backend, por separado):
tratarlo como sospechoso por defecto en cualquier código nuevo que compare o
agrupe fechas.

## 6. Convenciones de nomenclatura y estilo

### Nombres

- **Dominio en español:** métodos, servicios y rutas del negocio
  (`darMeGusta`, `ajustarStock`, `inicioDiaBogota`). Los `getX` heredados
  (`getProductos`, `getMeGusta`…) se renombran cuando se toca ese código, no
  en un cambio aparte.
- **`camelCase`** para variables, funciones y métodos; **`PascalCase`** para
  clases, interfaces y tipos; **`SCREAMING_SNAKE_CASE`** para constantes de
  módulo (`COSTO_DOMICILIO_DEFAULT`, `ESQUEMA_AJUSTE_PUNTOS`).
- **`snake_case`** en lo que viene o va a Postgres y en los bodies JSON del
  API (`monto_semanal`, `dias_esperados_semana`), porque son las columnas.
- **Archivos:** `kebab-case` con sufijo de rol: `*.module.ts`,
  `*.controller.ts`, `*.service.ts`, `*.pipe.ts`, `*.interceptor.ts`,
  `esquemas.ts` (uno por módulo), `*.tipos.ts` (interfaces que comparten
  varios archivos de un módulo cuando se parte un service, ej.
  `pedidos.tipos.ts`), `*.spec.ts`.
- **Rutas HTTP:** sustantivos en plural, sin verbos (`/turnos`,
  `/inventario/insumos/:id/ajustes`).
- **Tipos de entrada/salida:** interfaces TypeScript declaradas arriba del
  archivo del service que las usa (`CrearEmpleadoInput`, `EmpleadoDto`). Un
  controller no declara interfaces propias. Si un service se parte en varios
  y los tipos los usan todos, pasan a un `*.tipos.ts` del módulo.

### Formato

- Prettier en `apps/api` (`.prettierrc`: comillas simples, coma final en todo)
  integrado a ESLint como regla `prettier/prettier`: `npx eslint --fix` lo
  deja en regla. Sangría de 2 espacios.
- **`apps/web` no tiene config de Prettier: no correrlo ahí**, reformatea
  archivos enteros. Se edita a mano respetando el estilo del archivo.
- Comentarios solo cuando explican un *porqué* que el código no dice
  (una decisión, una trampa, una regla de negocio).

### Reglas de ESLint (`apps/api/eslint.config.mjs`)

Aplican a `src/**` sin specs:

| Regla | Límite |
|---|---|
| `max-lines` | 400 |
| `max-lines-per-function` | 50 (sin blancos ni comentarios) |
| `complexity` | 10 |
| `max-params` | 4 |
| `max-depth` | 3 |
| `no-explicit-any` | sin `any` |
| `no-magic-numbers` | sin números sueltos (se ignoran 0, 1, -1 y 100) |
| `explicit-function-return-type` | tipo de retorno declarado |
| `no-floating-promises` | sin promesas sin esperar |
| `no-unsafe-argument` | sin `any` pasado como argumento |
| `security/detect-object-injection` | sin acceso por clave externa |

Todas son `error` desde el 2026-11-02: el lint de `src` y `test` está en cero
y código nuevo que rompa una regla no pasa. Si una función no cabe en los
límites, se parte: lo puro a su archivo (ver sección 5), las dependencias de
un service a otros services (más de 4 parámetros en el constructor es una
señal de que hace demasiado) y los números a constantes con nombre
(`common/tiempo.ts` para unidades de tiempo).

`npx eslint "{src,test}/**/*.ts"` mide (el `npm run lint` lleva `--fix`, no
usarlo para medir). Las filas de Supabase se tipan con `.returns<T[]>()`,
`.maybeSingle<T>()` y `.single<T>()`, con las interfaces en `*.tipos.ts`.

### Reglas de código backend

- Excepciones: las de `@nestjs/common` (`BadRequestException`,
  `NotFoundException`, `ConflictException`…). Nunca `throw new Error()` plano
  en un controller o service público.
- Logger: `new Logger(NombreClase.name)`.
- Commits: conventional commits (`feat`, `fix`, `refactor`, `test`, `docs`…),
  sin atribución de IA (nunca `Co-Authored-By` ni similar).

## 7. Contrato HTTP del API (RFC 9110 y RFC 9457)

- **Errores:** siempre una excepción de Nest; el filtro global
  (`common/problem-details.filter.ts`) los responde como
  `application/problem+json` con `type`, `title`, `status`, `detail`,
  `instance` y, en validación, `errores[]`. El texto para el usuario va en
  `detail`; el web lo lee con `leerErrorApi()`
  (`apps/web/src/lib/error-api.ts`). No existe un campo `message`.
- **Entrada:** todo `:id` uuid lleva `UuidPipe`; `?limit=` lleva `LimitePipe`;
  las fechas `FechaPipe`; un body de forma simple lleva
  `ValidarBodyPipe(ESQUEMA_X)` con el esquema en el `esquemas.ts` del módulo
  (estricto: un campo desconocido es 400). Un body con arreglos anidados
  (ej. `detalle` de una compra) se valida línea por línea en el service y el
  controller lo dice en un comentario. Un `POST`, `PUT` o `PATCH` que no
  trae JSON es 415 (`ContentTypeGuard`).
- **Códigos:** `POST` que crea → 201 (con `@Ubicacion('/ruta/:id')` solo si
  existe ese `GET`); acción que no crea nada → `@HttpCode(200)`; `DELETE` →
  `@HttpCode(204)`; conflicto de estado (ya liquidada, duplicado) →
  `ConflictException` (409), no 400.
- **Rutas:** sustantivos en plural, sin verbos. Un cambio de estado es un
  `PATCH` del recurso; algo idempotente es `PUT` (ej. `likes/yo`). Una ruta
  que se reemplaza convive con la vieja marcada `@Deprecada('/nueva')` hasta
  que el web migre y pase una ventana de gracia. Quitar la vieja antes solo
  lo decide el dueño del negocio, de forma explícita y por escrito (ej. el
  sitio no tiene tráfico real); el revisor no lo infiere por su cuenta.
- **Caché:** un `GET` público e igual para todos lleva `@CachePublica(60)`;
  todo lo demás sale con `no-store` (lo pone un interceptor global). Un
  `GET` que el cliente vuelve a pedir justo después de escribir (comentarios,
  likes) no se cachea.
- **CORS:** `Location`, `Deprecation`, `Link` y `Retry-After` están
  expuestas; sin eso el navegador las oculta a un `fetch` de otro origen.
- **Red de seguridad de refactors:** `apps/api/test/rutas.snapshot.txt` fija
  las URLs. Mover código entre archivos no puede cambiarlas; un cambio de
  contrato se hace a propósito con `ACTUALIZAR_RUTAS=1 npm run test:e2e`.

## 8. Reglas de testing

- **Dónde:** specs unitarios `*.spec.ts` junto al código que prueban; e2e en
  `apps/api/test/*.e2e-spec.ts`. Comandos desde `apps/api`: `npm test` y
  `npm run test:e2e`.
- **Lo puro se testea sin Nest:** funciones de fechas, mappers, cálculo,
  plantillas, esquemas de validación y helpers extraídos tienen su spec sin
  levantar módulos. Una plantilla de correo o similar se cubre con snapshots
  (`__snapshots__`) normalizando el espaciado.
- **Un cambio de comportamiento lleva su test en el mismo commit.** Un bug de
  seguridad o de dinero se arregla primero con un test que falla (ej. el
  escape de `"` en la plantilla del domicilio).
- **E2E del contrato HTTP:** los de `validacion-http` y `semantica-http` usan
  controllers de juguete para probar las piezas (pipes, filtro, interceptores);
  `contrato-http` levanta la `AppModule` real con `configurarApp` y verifica
  404/401 como `problem+json`, 415, CORS y rutas retiradas.
- **Aislamiento de producción (obligatorio):** un e2e que carga `AppModule`
  hace `process.chdir(tmpdir())` y fija `SUPABASE_URL` a un puerto cerrado
  **antes** de cargar el módulo (por eso usa `require` con su
  `eslint-disable` justificado). Así `ConfigModule` no lee el `.env` real y
  ningún test toca la base de producción.
- **Nunca crear ventas ni pedidos de prueba corriendo el API local:** el API
  local escribe en la base de producción.
- **Arranque lento:** un `beforeAll` que compila `AppModule` lleva timeout
  explícito (30 s); con la caché de ts-jest fría pasa los 5 s por defecto.
- **Specs fuera de las reglas de tamaño:** `max-lines`, `complexity` y demás
  no aplican a specs, y el revisor (Guardian Angel) los excluye.
- **Cobertura mínima de una ruta nueva o cambiada:** su esquema de
  validación (caso válido, inválido y campo desconocido) y, si cambia el
  contrato, la tabla `rutas.snapshot.txt`.
- **Módulos apagados en producción** (hoy Nómina e Inventario): sus escrituras
  se cubren solo con tests; no hay dónde probarlas a mano.

## 9. Frontend (Next.js admin)

- Fetch autenticado: `adminFetch()` de `@/lib/admin-fetch` (agrega el bearer
  token de la sesión de Supabase). Nunca `fetch()` crudo hacia `/admin/*`.
- Errores del API: `leerErrorApi(res, 'mensaje por defecto')` (lee `detail`).
- `app/admin/layout.tsx` ya envuelve TODO el árbol `/admin/*` en
  `<RequireRol roles={['admin', 'empleado', 'mesero', 'domiciliario']}>`, y `GuardRuta`
  deja al mesero y al domiciliario solo en las páginas que los nombran en
  `limitados`: cualquier página nueva bajo
  `/admin` hereda ese guard sin hacer nada. Una página solo necesita su
  propio `<RequireRol roles={['admin']}>` cuando exige un nivel más estricto
  que el del layout (ver `configuracion`, `blog`, `usuarios`). Páginas de
  acceso general (`pos`, `inventario`, `pedidos`, `seguimiento`, `nomina`)
  correctamente NO llevan wrapper propio: no es un guard faltante, es
  composición con el layout. `seguimiento` es `admin`+`empleado` a propósito
  (varios pueden atender el WhatsApp, no solo el dueño) — confirmado contra
  los `@Roles(...)` reales de `admin/seguimiento-admin.controller.ts`, no
  contra este documento. El guard redirige solo si no hay sesión: no
  duplicar esa lógica a mano.
- Loading state: `<CargandoSkeleton filas={N} />`, no spinners ni skeletons
  hechos a mano.
- Constantes de negocio compartidas con el API (como el costo de domicilio) se
  leen de `NEGOCIO`, no se duplican.
- Estilos (sitio y panel): tokens por función (`bg-superficie`, `text-tinta`,
  `bg-accion`, `text-titular`…, en `globals.css`). Cambian solos con el tema:
  sin `dark:` (salvo los colores fijos de las gráficas) y sin `brand-*`,
  `zinc-*` ni `red-*`. Una sola acción roja por pantalla, texto mínimo de
  13 px y controles de 44 px (40 px dentro de un control segmentado).
- Sitio del cliente: cada página va dentro de `<Pagina>`
  (`components/tienda`), con los botones de `tienda/estilos.ts`. Reglas y
  secciones en `apps/web/docs/handoff-home.md`.
- Panel: `<EncabezadoPagina>`, los botones y campos de
  `components/formulario/estilos.ts`, `<Cifras>` para grupos de números y
  `<Segmentado>` para filtros. El menú (orden, permisos, módulos y avisos)
  sale de `lib/admin-navegacion.ts`: una página nueva se agrega ahí. Reglas
  en `apps/web/docs/handoff-panel.md`.

## 10. Deploy y verificación

- **Nunca correr `npm run build` local para "verificar" un cambio.** La
  verificación real es contra el entorno desplegado: Railway para
  `apps/api`, Vercel para `apps/web`, con `curl` o el navegador contra la URL
  real.
- Railway: proyecto `horebs-api` en la cuenta nueva (nov 2026, la anterior
  se quedó sin crédito). El servicio está conectado a GitHub (`main`, `Root
  directory: apps/api`) y **despliega solo con cada push a `main`**. El
  servicio de Railway puede cambiar de cuenta o de proyecto; la URL pública
  del API no: ver `api.pizzeriahorebs.shop` en la sección 2.
- Vercel: el proyecto real es `horebs-web`; despliega solo cuando el commit
  toca `apps/web`. Hay un `vercel.json` suelto en la raíz (no trackeado en
  git, con una config `experimentalServices` deprecada) que rompe cualquier
  deploy manual desde la raíz: si un deploy por CLI falla raro, revisar eso
  antes que nada.
- Tras un deploy, comprobar con `curl -i` contra la URL real: `/health` en
  200, un 404 como `application/problem+json`, y que una ruta retirada
  responda 404.
- Nunca commitear archivos `.env` ni `.env.local` con credenciales reales.
- Todo cambio al esquema de Supabase debe reflejarse también en los
  tipos/interfaces de `apps/api`.
- Horario de cambios riesgosos: el local abre de 4:00pm a 11:00pm
  (Bogotá); lo que pueda romper rutas se despliega fuera de ese horario.

## 11. Checklists de revisión y Pull Requests

### Qué debe frenar una review (bloqueante)

- [ ] Un precio, horario, dirección o dato de negocio que no venga de
      Supabase ni de este documento.
- [ ] Un enlace o referencia a `pizzeriahorebs.com`.
- [ ] Comparación o agrupación de fechas sin conversión explícita a
      `America/Bogota`.
- [ ] `axios`, un ORM, `class-validator` o una carpeta `dto/` nueva.
- [ ] Un `console.log` en vez de `Logger`, o un `throw new Error()` plano en
      un endpoint público.
- [ ] Un `fetch()` a `/admin/*` sin pasar por `adminFetch()`.
- [ ] Un body sin `ValidarBodyPipe` (salvo el caso de arreglos anidados
      comentado) o un `:id` sin `UuidPipe`.
- [ ] Una ruta nueva con verbo en la URL, o un `DELETE` sin `@HttpCode(204)`,
      o un conflicto de estado respondido como 400.
- [ ] Una ruta reemplazada que se borra sin `@Deprecada` y sin decisión
      explícita del dueño.
- [ ] Un `process.env` directo fuera de `ConfigService` y el bootstrap.
- [ ] Más advertencias de ESLint que antes en los archivos tocados.

### Checklist de código (autor y revisor)

- [ ] El controller solo delega; la lógica y las interfaces viven en el
      service.
- [ ] Ningún archivo pasa de 400 líneas, ninguna función de 50, complejidad
      10, 4 parámetros, 3 niveles de anidación; lo puro se extrajo y se testea.
- [ ] No hay un bloque de más de tres líneas repetido.
- [ ] Los nombres del dominio están en español y los archivos siguen el
      sufijo de rol.
- [ ] Los errores de Supabase pasan por `errorDeBase`.
- [ ] El trabajo no crítico (mail, avisos) es fire-and-forget con su `.catch()`.
- [ ] Un cambio de esquema de Supabase está reflejado en las interfaces.
- [ ] Comentarios solo donde explican un porqué.

### Checklist de tests

- [ ] El comportamiento nuevo o cambiado tiene su test en el mismo commit.
- [ ] Los esquemas nuevos se prueban con caso válido, inválido y campo
      desconocido.
- [ ] Si cambió una URL: `rutas.snapshot.txt` actualizado a propósito
      (`ACTUALIZAR_RUTAS=1 npm run test:e2e`) y el diff muestra solo lo
      esperado.
- [ ] `npm test` y `npm run test:e2e` pasan en `apps/api`.
- [ ] Ningún test toca la base de producción ni crea ventas de prueba.

### Checklist de commit y Pull Request

- [ ] Commit en conventional commits, sin `Co-Authored-By` ni atribución de IA.
- [ ] Commits pequeños y por tema: el revisor automático lee los archivos
      completos y tiene timeout de 300 s; un commit grande lo agota.
- [ ] Sin `.env`, `.env.local` ni credenciales en el diff.
- [ ] `npx eslint` de los archivos tocados sin errores nuevos; en `apps/web`
      sin Prettier.
- [ ] La descripción del PR dice qué cambia, por qué, y si rompe el contrato
      HTTP (rutas retiradas, códigos de estado, campos de error).
- [ ] Si el web depende del cambio del API (o al revés), el orden de deploy
      está dicho: primero lo compatible, después lo que quita.
- [ ] Después del merge: redeploy de Railway si tocó `apps/api`, y la
      verificación con `curl -i` de la sección 10.
