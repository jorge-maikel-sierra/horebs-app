import type { ProductoDto } from '../catalog/catalog.service';
import { descripcionCorta, respuestaPrecio, textoPrecio } from './precios-bot';

const pizza = {
  id: 'p-1',
  nombre: 'Pizza Hawaiana',
  variantes: [
    { id: 'v-1', nombre: 'Personal', precio: 15000, precio_oferta: null },
    { id: 'v-2', nombre: 'Mediana', precio: 35000, precio_oferta: null },
    { id: 'v-3', nombre: 'Grande', precio: 45000, precio_oferta: null },
  ],
} as unknown as ProductoDto;

describe('textoPrecio: solo el tamaño preguntado', () => {
  it.each(['precio de la pizza personal', 'precio de la hawaiana personal'])(
    '"%s" no trae mediana ni grande',
    (consulta) => {
      const texto = textoPrecio(consulta, [pizza]);
      expect(texto).toContain('Personal');
      expect(texto).not.toMatch(/Mediana|Grande/);
    },
  );

  it('sin tamaño trae los tres', () => {
    expect(textoPrecio('precio de la pizza', [pizza])).toMatch(
      /Personal[\s\S]*Mediana[\s\S]*Grande/,
    );
  });
});

describe('respuestaPrecio: preguntas generales del 3 dic 2026', () => {
  it.each([
    'Buenas Noches Q Costo Tiene La Piza',
    '¿Rango de precios del restaurante?',
  ])('"%s" recibe la tabla de precios', (consulta) => {
    expect(respuestaPrecio(consulta, [pizza])?.tipo).toBe('general');
  });
});

describe('descripcionCorta del combo (8 dic 2026)', () => {
  it('deja la primera frase, sin paréntesis ni vigencia', () => {
    expect(
      descripcionCorta(
        'Pizza personal de jamón y queso + Coca-Cola 400 ml o Jugo Hit 400 ml + domicilio incluido en la zona de entrega habitual (zonas lejanas pagan la diferencia). Promoción de diciembre 2026, del 1 al 30 de diciembre.',
      ),
    ).toBe(
      'Pizza personal de jamón y queso + Coca-Cola 400 ml o Jugo Hit 400 ml + domicilio incluido en la zona de entrega habitual.',
    );
  });

  it('sin descripción no agrega nada', () => {
    expect(descripcionCorta(null)).toBeNull();
    expect(descripcionCorta('')).toBeNull();
  });
});
