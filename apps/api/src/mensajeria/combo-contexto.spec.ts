import type { ProductoDto } from '../catalog/catalog.service';
import { mostroElCombo, respuestaTrasElCombo } from './combo-contexto';

const PRODUCTOS = [
  {
    nombre: 'Combo Personal',
    variantes: [
      { id: 'v-coca', nombre: 'Con Coca-Cola 400 ml' },
      { id: 'v-jugo', nombre: 'Con Jugo Hit 400 ml' },
    ],
  },
] as unknown as ProductoDto[];

describe('respuesta tras ver el combo', () => {
  it.each([
    ['Con Coca cola', 'v-coca'],
    ['con jugo porfa', 'v-jugo'],
  ])('"%s" elige la bebida', (texto, varianteId) => {
    expect(respuestaTrasElCombo(texto, PRODUCTOS)).toEqual({
      tipo: 'bebida',
      varianteId,
    });
  });

  it('pedir un ingrediente es un cambio', () => {
    expect(
      respuestaTrasElCombo('Y si le coloca peperoni y maiz', PRODUCTOS),
    ).toEqual({ tipo: 'cambios' });
  });

  it('otra cosa no es del combo', () => {
    expect(respuestaTrasElCombo('para dos personas', PRODUCTOS)).toBeNull();
    expect(mostroElCombo('Menú enviado como catálogo de WhatsApp.')).toBe(
      false,
    );
  });
});
