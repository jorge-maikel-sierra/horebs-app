import { pasoNombre, pasoTelefono } from './checkout-pasos';
import type { CheckoutWhatsapp } from './conversaciones.tipos';

describe('pasoNombre con la calle en un segundo mensaje', () => {
  it('anexa la calle a la dirección en vez de tomarla por un nombre', () => {
    const checkout: CheckoutWhatsapp = {
      paso: 'nombre',
      modalidad: 'domicilio',
      direccion: 'Edificio torrenova',
    };
    const r = pasoNombre(checkout, {
      tipo: 'texto',
      texto: 'Calle 13 # 11a-21',
    });
    expect(checkout.direccion).toBe('Edificio torrenova, Calle 13 # 11a-21');
    expect(r.tipo).toBe('responder');
    expect(r.tipo === 'responder' && r.texto).toContain('nombre');
  });

  it('sin dirección previa sigue pidiendo el nombre', () => {
    const checkout: CheckoutWhatsapp = { paso: 'nombre', modalidad: 'retiro' };
    const r = pasoNombre(checkout, {
      tipo: 'texto',
      texto: 'Calle 13 # 11a-21',
    });
    expect(r.tipo === 'responder' && r.texto).toContain('No alcancé');
  });
});

describe('mensaje con nombre, teléfono y pago juntos', () => {
  it('toma el nombre, el teléfono y la referencia, y sigue', () => {
    const checkout: CheckoutWhatsapp = {
      paso: 'nombre',
      modalidad: 'domicilio',
    };
    const r = pasoNombre(checkout, {
      tipo: 'texto',
      texto:
        'MAYELIS PACHECO\n3158348444\nSoy la guarda, yo la recibo\nEfectivo',
    });
    expect(checkout.nombre).toBe('Mayelis');
    expect(checkout.apellido).toBe('Pacheco');
    expect(checkout.telefono).toBe('3158348444');
    expect(checkout.nota).toBe('Soy la guarda, yo la recibo');
    expect(r).toEqual({ tipo: 'avanzar', telefonoNuevo: '3158348444' });
  });

  it('con solo el nombre pide el apellido', () => {
    const checkout: CheckoutWhatsapp = { paso: 'nombre' };
    const r = pasoNombre(checkout, {
      tipo: 'texto',
      texto: 'Mayra\n3213913722',
    });
    expect(r.tipo === 'responder' && r.texto).toContain('apellido');
  });
});

describe('pasoTelefono con el teléfono dentro de otro texto', () => {
  it('lo encuentra en un mensaje de varias líneas', () => {
    const checkout: CheckoutWhatsapp = { paso: 'telefono' };
    const r = pasoTelefono(checkout, {
      tipo: 'texto',
      texto: 'Mayra\nCarrera 26 # 33 a 29\n3213913722\nEfectivo',
    });
    expect(checkout.telefono).toBe('3213913722');
    expect(r.tipo).toBe('avanzar');
  });
});
