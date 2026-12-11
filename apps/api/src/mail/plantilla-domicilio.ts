import { idCortoPedido } from '../common/pedido-numero';
import { escaparHtml } from '../common/escapar-html';
import {
  caja,
  COLOR,
  dinero,
  envolverCorreo,
  ESPACIO,
  ETIQUETA,
  fila,
} from './estilo-correo';
import {
  interpretarNotas,
  textoDePizza,
  type DetallePizza,
} from './detalle-pizzas';

/** Correo de aviso de domicilio: datos que recibe y HTML que arma. */

export interface NotificacionDomicilio {
  pedidoId: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  direccionEntrega: string;
  items: { cantidad: number; nombre: string; precioUnitario: number }[];
  costoDomicilio: number | null;
  metodoPago: string;
  total: number;
  notas: string | null;
  /** Correo del domiciliario asignado; sin él va a todos los activos. */
  destinatario?: string;
}

export const METODO_PAGO_LABEL: Record<string, string> = {
  efectivo: 'Efectivo — cobrar al entregar',
  transferencia: 'Transferencia — ya pagado',
  tarjeta: 'Tarjeta — ya pagado',
};

function filaTelefono(telefono: string | null): string {
  if (!telefono) return '';
  return `<p style="${ETIQUETA}margin-top:10px;">Teléfono</p>
    <p style="margin:2px 0 0;font-size:15px;"><a href="tel:${escaparHtml(telefono)}" style="color:${COLOR.lateral};font-weight:700;text-decoration:none;">${escaparHtml(telefono)}</a></p>`;
}

function bloqueCliente(datos: NotificacionDomicilio): string {
  return fila(
    caja(`<p style="${ETIQUETA}">Cliente</p>
    <p style="margin:2px 0 0;font-size:17px;font-weight:800;color:${COLOR.texto};">${escaparHtml(datos.clienteNombre)}</p>
    ${filaTelefono(datos.clienteTelefono)}
    <p style="${ETIQUETA}margin-top:10px;">Dirección de entrega</p>
    <p style="margin:2px 0 0;font-size:15px;color:${COLOR.texto};">${escaparHtml(datos.direccionEntrega)}</p>`),
    ESPACIO.amplio,
  );
}

function filaItem(item: NotificacionDomicilio['items'][number]): string {
  const subtotal = item.cantidad * item.precioUnitario;
  const precioUnidad =
    item.cantidad > 1
      ? `<span style="color:${COLOR.secundario};font-size:13px;"> (${dinero(item.precioUnitario)} c/u)</span>`
      : '';
  return `<tr>
    <td style="padding:9px 0;border-bottom:1px solid ${COLOR.borde};color:${COLOR.texto};font-size:15px;">
      <span style="display:inline-block;min-width:28px;font-weight:800;color:${COLOR.primario};">${item.cantidad}×</span>${escaparHtml(item.nombre)}${precioUnidad}
    </td>
    <td align="right" style="padding:9px 0;border-bottom:1px solid ${COLOR.borde};color:${COLOR.texto};font-size:15px;font-weight:700;white-space:nowrap;">${dinero(subtotal)}</td>
  </tr>`;
}

function bloqueItems(items: NotificacionDomicilio['items']): string {
  return fila(`<p style="${ETIQUETA}margin-bottom:4px;">Pedido</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.map(filaItem).join('')}</table>`);
}

function lineaDetalle(etiqueta: string, valor: string): string {
  return `<p style="margin:4px 0 0;font-size:14px;color:${COLOR.texto};"><strong>${etiqueta}:</strong> ${escaparHtml(valor)}</p>`;
}

function tarjetaPizza(p: DetallePizza): string {
  const titulo = p.sabor2
    ? `${p.cantidad}× Pizza ${escaparHtml(p.tamano)} · mitad y mitad`
    : `${p.cantidad}× ${escaparHtml(p.sabor1)} · ${escaparHtml(p.tamano)}`;
  const lineas = [
    p.sabor2 ? lineaDetalle('Primer sabor', p.sabor1) : '',
    p.sabor2 ? lineaDetalle('Segundo sabor', p.sabor2) : '',
    ...p.adicionales.map((a) => lineaDetalle('Adicional', a)),
    p.quitar ? lineaDetalle('Quitar / sustituir', p.quitar) : '',
    p.coccion ? lineaDetalle('Cocción', p.coccion) : '',
    p.observaciones ? lineaDetalle('Observaciones', p.observaciones) : '',
  ];
  return `<div style="margin-top:8px;">${caja(
    `<p style="margin:0;font-size:15px;font-weight:800;color:${COLOR.lateral};">${titulo}</p>${lineas.join('')}`,
  )}</div>`;
}

function bloqueDetalle(pizzas: DetallePizza[]): string {
  if (pizzas.length === 0) return '';
  return fila(
    `<p style="${ETIQUETA}">Cómo va cada pizza</p>${pizzas.map(tarjetaPizza).join('')}`,
  );
}

function bloqueCostoDomicilio(costo: number | null): string {
  if (!costo) return '';
  return fila(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="color:${COLOR.secundario};font-size:14px;">Domicilio</td>
      <td align="right" style="color:${COLOR.texto};font-size:14px;font-weight:700;">${dinero(costo)}</td>
    </tr></table>`,
    ESPACIO.corto,
  );
}

function bloquePago(datos: NotificacionDomicilio): string {
  const esEfectivo = datos.metodoPago === 'efectivo';
  const metodo = METODO_PAGO_LABEL[datos.metodoPago] ?? datos.metodoPago;
  const titulo = esEfectivo
    ? '💵 COBRAR EN EFECTIVO'
    : `✅ YA PAGADO — ${metodo.split(' —')[0].toUpperCase()}`;
  return fila(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${esEfectivo ? COLOR.primario : COLOR.verde};border-radius:12px;"><tr><td style="padding:14px 18px;">
      <p style="margin:0 0 6px;color:#ffffff;font-size:13px;font-weight:700;letter-spacing:0.3px;">${titulo}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="color:#ffffff;font-size:15px;font-weight:600;">${esEfectivo ? 'Total a cobrar' : 'Total del pedido'}</td>
        <td align="right" style="color:#ffffff;font-size:22px;font-weight:800;">${dinero(datos.total)}</td>
      </tr></table>
    </td></tr></table>`,
  );
}

function bloqueNotas(otras: string[]): string {
  if (otras.length === 0) return '';
  const texto = otras.map(escaparHtml).join('<br>');
  return fila(`<p style="${ETIQUETA}">Notas</p>
    <p style="margin:4px 0 0;font-size:14px;color:${COLOR.aviso};background-color:${COLOR.avisoSuave};border-left:4px solid ${COLOR.acento};padding:8px 12px;border-radius:6px;">${texto}</p>`);
}

export function construirHtmlDomicilio(datos: NotificacionDomicilio): string {
  const { pizzas, otras } = interpretarNotas(datos.notas);
  return envolverCorreo({
    titulo: '🛵 Nuevo pedido a domicilio',
    pie: `Pedido #${idCortoPedido(datos.pedidoId)} · Pizzería Horebs`,
    redes: true,
    cuerpo: [
      bloqueCliente(datos),
      bloqueItems(datos.items),
      bloqueDetalle(pizzas),
      bloqueCostoDomicilio(datos.costoDomicilio),
      bloquePago(datos),
      bloqueNotas(otras),
    ].join(''),
  });
}

/** La misma información en texto plano, para clientes de correo sin HTML. */
export function construirTextoDomicilio(datos: NotificacionDomicilio): string {
  const { pizzas, otras } = interpretarNotas(datos.notas);
  const items = datos.items.map(
    (i) =>
      `${i.cantidad}× ${i.nombre} — ${dinero(i.cantidad * i.precioUnitario)}`,
  );
  const detalle = pizzas.flatMap((p) => ['', ...textoDePizza(p)]);
  return [
    `Cliente: ${datos.clienteNombre}`,
    datos.clienteTelefono ? `Teléfono: ${datos.clienteTelefono}` : null,
    `Dirección: ${datos.direccionEntrega}`,
    '',
    'Pedido:',
    ...items,
    ...(detalle.length ? ['', 'Cómo va cada pizza:', ...detalle] : []),
    '',
    datos.costoDomicilio ? `Domicilio: ${dinero(datos.costoDomicilio)}` : null,
    `Total: ${dinero(datos.total)}`,
    `Pago: ${METODO_PAGO_LABEL[datos.metodoPago] ?? datos.metodoPago}`,
    otras.length ? `Notas: ${otras.join(' / ')}` : null,
  ]
    .filter((l) => l !== null)
    .join('\n');
}
