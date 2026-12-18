import { armarAvisoDerivacion } from './aviso-derivacion';

const RESUMEN = [
  '*Resumen de tu pedido*',
  'Cliente: Jorge Sierra',
  '- 1x Pizza Vegetariana (Mediana): $35.000',
  'Domicilio a Carrera 7H1 # 33 - 66: $5.000',
  '*Total: $40.000*',
  '',
  '¿Cuál va a ser tu método de pago: *efectivo*, *transferencia* o *tarjeta*?',
].join('\n');

const CON_PEDIDO = [
  { direccion: 'entrante' as const, texto: 'Hola' },
  { direccion: 'saliente_bot' as const, texto: RESUMEN },
  { direccion: 'entrante' as const, texto: 'Transferencia' },
];

describe('armarAvisoDerivacion', () => {
  it('con resumen: nombre, contacto, total y link de WhatsApp', () => {
    const texto = armarAvisoDerivacion({
      canal: 'whatsapp',
      identificadorExterno: '573187592616',
      telefono: '573187592616',
      mensajes: CON_PEDIDO,
    });
    expect(texto).toContain('🔔 *Cliente esperando atención*');
    expect(texto).toContain('Jorge Sierra · +57 318 759 2616');
    expect(texto).toContain('Pedido: $40.000');
    expect(texto).toContain('Último mensaje: "Transferencia"');
    expect(texto).toContain('Escribile: https://wa.me/573187592616');
    expect(texto).toContain('/admin/seguimiento');
  });

  it('con pedido creado: número y enlace a pedidos', () => {
    const texto = armarAvisoDerivacion({
      canal: 'whatsapp',
      identificadorExterno: '573187592616',
      telefono: '573187592616',
      mensajes: CON_PEDIDO,
      pedido: { id: 'abcdef12-0000', total: 40000, metodoPago: 'efectivo' },
    });
    expect(texto).toContain('🛒 *Nuevo pedido por WhatsApp* #');
    expect(texto).toContain('/admin/pedidos');
  });

  it('sin pedido: avisa que pidió hablar con una persona', () => {
    const texto = armarAvisoDerivacion({
      canal: 'whatsapp',
      identificadorExterno: '573001112233',
      telefono: '573001112233',
      mensajes: [{ direccion: 'entrante', texto: 'quiero hablar con alguien' }],
    });
    expect(texto).toContain('+57 300 111 2233');
    expect(texto).toContain('Pidió hablar con una persona');
  });

  it('Messenger no tiene teléfono: sin link de WhatsApp', () => {
    const texto = armarAvisoDerivacion({
      canal: 'messenger',
      identificadorExterno: 'psid-1',
      telefono: null,
      mensajes: [{ direccion: 'entrante', texto: 'hola' }],
    });
    expect(texto).toContain('messenger psid-1');
    expect(texto).not.toContain('wa.me');
  });

  it('con motivo: lo pone primero, con advertencia', () => {
    const texto = armarAvisoDerivacion({
      canal: 'instagram',
      identificadorExterno: 'ig-123',
      telefono: null,
      mensajes: [],
      motivo:
        'No se pudo notificar al cliente en Instagram por ventana cerrada',
    });
    expect(texto.split('\n')[0]).toBe(
      '⚠️ *No se pudo notificar al cliente en Instagram por ventana cerrada*',
    );
  });
});
