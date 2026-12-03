import {
  cambioDeModalidad,
  sinMetodoDePago,
  soloDicePago,
} from './checkout-capturas';
import { esNombrePlausible } from './checkout-whatsapp';
import { entradaConHistorial } from './historial-modelo';
import {
  payloadEstadoManual,
  payloadPausaCheckout,
} from './conversaciones-reglas';

const texto = (t: string) => ({ tipo: 'texto' as const, texto: t });

describe('capturas fuera de turno en el checkout', () => {
  it('quita el método de pago del nombre', () => {
    expect(sinMetodoDePago('Ana Pérez Transferencia')).toBe('Ana Pérez');
  });

  it('reconoce un mensaje que solo dice cómo paga', () => {
    expect(soloDicePago(texto('Pago en efectivo'))).toBe(true);
    expect(soloDicePago(texto('Ana Pérez efectivo'))).toBe(false);
  });

  it('un "Retiro" escrito o tocado cambia la modalidad', () => {
    expect(cambioDeModalidad(texto('🏃 Retiro'))).toBe('retiro');
    expect(cambioDeModalidad({ tipo: 'boton', id: 'ck:mod:local' })).toBe(
      'local',
    );
    expect(cambioDeModalidad(texto('Calle 1 frente al local'))).toBeNull();
  });

  it('una palabra del menú no es un nombre', () => {
    expect(esNombrePlausible('Pizza')).toBe(false);
  });
});

describe('entradaConHistorial', () => {
  it('sin historial manda solo el mensaje', () => {
    expect(
      entradaConHistorial([{ direccion: 'entrante', texto: 'hola' }], 'hola'),
    ).toBe('hola');
  });

  it('incluye lo ya hablado, sin repetir el mensaje actual', () => {
    const entrada = entradaConHistorial(
      [
        { direccion: 'saliente_humano', texto: 'Son 36 mil' },
        { direccion: 'entrante', texto: '¿31 o 36?' },
      ],
      '¿31 o 36?',
    );
    expect(entrada).toContain('Pizzería: Son 36 mil');
    expect(entrada.match(/31 o 36/g)).toHaveLength(1);
  });
});

describe('intervención de una persona', () => {
  it('cambiar el estado a mano no borra carrito ni checkout', () => {
    const payload = payloadEstadoManual('derivado');
    expect(payload).not.toHaveProperty('carrito_pendiente');
    expect(payload).not.toHaveProperty('checkout');
  });

  it('el checkout queda en pausa y sin seguimiento', () => {
    expect(payloadPausaCheckout({ paso: 'modalidad' })).toEqual({
      checkout: { paso: 'modalidad', pausado: true },
      seguimiento_etapa: 'oferta_enviada',
    });
  });
});
