import { pasoNombre } from './checkout-pasos';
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
