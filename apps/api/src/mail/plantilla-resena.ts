import { ENLACE_RESENA_GOOGLE } from '../common/contacto';
import { idCortoPedido } from '../common/pedido-numero';
import { boton, COLOR, envolverCorreo, ESPACIO, fila } from './estilo-correo';

/** Correo al cliente web cuando se entrega su pedido: le pide la reseña en Google. */

export interface InvitacionResena {
  nombre: string;
  pedidoId: string;
}

export interface CorreoArmado {
  subject: string;
  text: string;
  html: string;
}

export function correoInvitacionResena(datos: InvitacionResena): CorreoArmado {
  const numero = `#${idCortoPedido(datos.pedidoId)}`;
  const nombre = datos.nombre.trim();
  const saludo = nombre ? `¡Hola, ${nombre}!` : '¡Hola!';
  return {
    subject: `🍕 Tu pedido ${numero} ya llegó — ¿qué tal estuvo?`,
    text: [
      saludo,
      '',
      `Tu pedido ${numero} de Pizzería Horebs ya fue entregado. ¡Que lo disfrutes!`,
      '',
      'Si te gustó, nos ayudas mucho con tu reseña en Google (toma menos de un minuto):',
      ENLACE_RESENA_GOOGLE,
      '',
      'Gracias por pedirnos.',
    ].join('\n'),
    html: envolverCorreo({
      titulo: saludo,
      pie: 'Gracias por pedirnos · Pizzería Horebs',
      cuerpo: [
        fila(
          `<p style="margin:0;font-size:15px;line-height:1.5;color:${COLOR.texto};">Tu pedido <strong>${numero}</strong> de Pizzería Horebs ya fue entregado. ¡Que lo disfrutes! 🍕</p>`,
          ESPACIO.amplio,
        ),
        fila(
          `<p style="margin:0;font-size:15px;line-height:1.5;color:${COLOR.texto};">Si te gustó, nos ayudas mucho con tu reseña en Google. Toma menos de un minuto.</p>`,
        ),
        fila(
          `<p style="margin:0;text-align:center;">${boton('⭐ Dejar mi reseña', ENLACE_RESENA_GOOGLE)}</p>`,
          ESPACIO.grande,
        ),
      ].join(''),
    }),
  };
}
