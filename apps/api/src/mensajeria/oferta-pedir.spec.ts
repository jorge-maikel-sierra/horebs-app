import type { ProductoDto } from '../catalog/catalog.service';
import { varianteDeBoton } from './checkout-whatsapp';
import { interactivoBotones } from './mensajes-interactivos';
import { ofertaProducto, productoAncla } from './oferta-pedir';

const ESPECIAL = {
  id: 'p-esp',
  nombre: 'Pizza Horebs Especial',
  imagen_url: 'https://fotos.test/especial.jpg',
  variantes: [
    { id: 'v-p', nombre: 'Personal', precio: 26000, precio_oferta: null },
    { id: 'v-m', nombre: 'Mediana', precio: 42000, precio_oferta: 40000 },
    { id: 'v-g', nombre: 'Grande', precio: 56000, precio_oferta: null },
  ],
} as unknown as ProductoDto;

const PANZEROTTI = {
  id: 'p-pz',
  nombre: 'Panzerotti',
  imagen_url: null,
  variantes: ['a', 'b', 'c', 'd'].map((id) => ({
    id,
    nombre: `Sabor ${id}`,
    precio: 9000,
    precio_oferta: null,
  })),
} as unknown as ProductoDto;

describe('ofertaProducto', () => {
  it('trae foto, precio vigente (la oferta si hay) y un botón por tamaño', () => {
    const oferta = ofertaProducto(ESPECIAL, 'cuanto vale la especial');
    expect(oferta.imagenUrl).toBe('https://fotos.test/especial.jpg');
    expect(oferta.cuerpo).toContain('• Mediana: $40.000');
    expect(oferta.botones.map((b) => b.id)).toEqual([
      'ck:pedir:v-p',
      'ck:pedir:v-m',
      'ck:pedir:v-g',
    ]);
  });

  it('solo el tamaño preguntado, con "Pedir ahora" y el menú', () => {
    const oferta = ofertaProducto(ESPECIAL, 'precio de la especial grande');
    expect(oferta.cuerpo).not.toMatch(/Personal|Mediana/);
    expect(oferta.botones).toEqual([
      { id: 'ck:pedir:v-g', titulo: '🛒 Pedir ahora' },
      { id: 'ck:lomismo:menu', titulo: 'Ver el menú' },
    ]);
  });

  it('con más de tres variantes no caben los botones: va "Ver el menú"', () => {
    const oferta = ofertaProducto(PANZEROTTI, 'precio panzerotti');
    expect(oferta.botones).toEqual([
      { id: 'ck:lomismo:menu', titulo: 'Ver el menú' },
    ]);
    expect(oferta.cuerpo).toContain('Dime cuál quieres');
  });

  it('el encabezado va arriba del nombre', () => {
    const oferta = ofertaProducto(ESPECIAL, '', '⭐ La firma de la casa');
    expect(oferta.cuerpo.split('\n').slice(0, 2)).toEqual([
      '⭐ La firma de la casa',
      '*Pizza Horebs Especial* 🍕',
    ]);
  });
});

describe('productoAncla', () => {
  it('es la Horebs Especial', () => {
    expect(productoAncla([PANZEROTTI, ESPECIAL])).toBe(ESPECIAL);
  });

  it('null si no está en el catálogo', () => {
    expect(productoAncla([PANZEROTTI])).toBeNull();
  });
});

describe('varianteDeBoton', () => {
  it.each([
    ['ck:pedir:v-1', 'v-1'],
    ['ck:combo:v-2', 'v-2'],
    ['ck:pedir:', null],
    ['ck:lomismo:menu', null],
  ])('%s → %s', (id, esperada) => {
    expect(varianteDeBoton(id)).toBe(esperada);
  });
});

describe('interactivoBotones con foto', () => {
  it('pone la imagen de encabezado', () => {
    const msg = interactivoBotones('Hola', [{ id: 'x', titulo: 'X' }], 'u');
    expect(msg.header).toEqual({ type: 'image', image: { link: 'u' } });
  });

  it('sin imagen no lleva encabezado', () => {
    expect(interactivoBotones('Hola', [])).not.toHaveProperty('header');
  });
});
