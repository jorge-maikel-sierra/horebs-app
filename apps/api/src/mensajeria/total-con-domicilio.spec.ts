import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import {
  pideTotalConDomicilio,
  textoTotalConDomicilio,
} from './total-con-domicilio';

const item = (
  extra: Partial<ItemCarritoResuelto> = {},
): ItemCarritoResuelto => ({
  varianteId: 'v1',
  productoNombre: 'Pizza Jamón Pollo',
  varianteNombre: 'Grande',
  conTamanos: true,
  cantidad: 1,
  precio: 45000,
  ...extra,
});

describe('pideTotalConDomicilio', () => {
  it.each([
    'Cuanto es con el domicilio',
    '¿cuánto sería en total?',
    'cuanto me sale todo junto',
  ])('%s pide el total', (t) => expect(pideTotalConDomicilio(t)).toBe(true));

  it.each(['¿cuánto cuesta el domicilio?', 'Calle 4 # 5-53', 'hola'])(
    '%s no es la pregunta del total',
    (t) => expect(pideTotalConDomicilio(t)).toBe(false),
  );
});

describe('textoTotalConDomicilio', () => {
  it('suma el domicilio al carrito', () => {
    expect(textoTotalConDomicilio([item()], true)).toContain('$50.000');
  });
  it('en retiro no cobra domicilio', () => {
    expect(textoTotalConDomicilio([item()], false)).toContain('$45.000');
  });
  it('el combo ya lo trae incluido', () => {
    const texto = textoTotalConDomicilio(
      [item({ precio: 21900, domicilioIncluido: true })],
      true,
    );
    expect(texto).toContain('$21.900');
    expect(texto).toContain('incluido');
  });
  it('carrito vacío no responde', () => {
    expect(textoTotalConDomicilio([], true)).toBeNull();
  });
});
