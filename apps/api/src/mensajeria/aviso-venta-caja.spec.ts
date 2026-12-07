import { debeAvisarVentaCaja, textoVentaCaja } from './aviso-venta-caja';

const ID = 'abcd1234-0000-0000-0000-000000000000';

describe('debeAvisarVentaCaja', () => {
  it.each([
    ['whatsapp', 'domicilio', true],
    ['whatsapp_bot', 'retiro', true],
    ['whatsapp', 'local', false],
    ['mostrador', 'domicilio', false],
    ['llamada', 'domicilio', false],
    [null, 'domicilio', false],
  ])('origen %s y modalidad %s → %s', (origen, modalidad, esperado) => {
    expect(
      debeAvisarVentaCaja({ id: ID, modalidad, origen_venta: origen }),
    ).toBe(esperado);
  });
});

describe('textoVentaCaja', () => {
  it('un domicilio dice el número y el tiempo de entrega', () => {
    const texto = textoVentaCaja({
      id: ID,
      modalidad: 'domicilio',
      origen_venta: 'whatsapp',
    });
    expect(texto).toContain('*#');
    expect(texto).toContain('unos 30 minutos');
  });

  it('un retiro dice que lo esperamos', () => {
    expect(
      textoVentaCaja({ id: ID, modalidad: 'retiro', origen_venta: 'whatsapp' }),
    ).toContain('recogerlo');
  });
});
