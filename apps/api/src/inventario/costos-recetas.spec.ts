import { calcularCostos } from './costos-recetas';

const insumos = [
  { id: 'i-queso', nombre: 'Queso', costo_unitario_g: 20 },
  { id: 'i-harina', nombre: 'Harina', costo_unitario_g: 2 },
  { id: 'i-pina', nombre: 'Piña', costo_unitario_g: 0 },
  { id: 'i-caja', nombre: 'Caja de pizza 24x24', costo_unitario_g: 1500 },
];
const subrecetas = [
  {
    id: 's-masa',
    rendimiento_g: 100,
    subreceta_componentes: [
      { insumo_id: 'i-harina', cantidad_necesaria_g: 50 },
    ],
  },
];
const variantes = [
  {
    id: 'v-pizza',
    nombre: 'Personal',
    productos: { nombre: 'Jamón', categorias: { nombre: 'Pizza' } },
  },
  {
    id: 'v-bebida',
    nombre: '400ml',
    productos: { nombre: 'Gaseosa', categorias: { nombre: 'Bebidas' } },
  },
];

const receta = (
  id: string,
  variante: string,
  comps: { insumo?: string; sub?: string; g: number }[],
  activa = true,
) => ({
  id,
  nombre: id,
  variante_id: variante,
  activa,
  receta_componentes: comps.map((c) => ({
    tipo_componente: c.sub ? ('subreceta' as const) : ('insumo' as const),
    insumo_id: c.insumo ?? null,
    subreceta_id: c.sub ?? null,
    cantidad_necesaria_g: c.g,
  })),
});

describe('calcularCostos', () => {
  it('suma insumos, subrecetas y la caja de la pizza al costo de la variante', () => {
    const r = calcularCostos({
      insumos,
      subrecetas,
      recetas: [
        receta('r1', 'v-pizza', [
          { insumo: 'i-queso', g: 100 },
          { sub: 's-masa', g: 200 },
        ]),
      ],
      variantes,
    });
    expect(r.subrecetas.get('s-masa')).toBe(100);
    // queso 2000 + masa (100 / 100 g = 1 por g × 200) = 2200 + caja 1500
    expect(r.recetas.get('r1')).toBe(2200);
    expect(r.variantes).toEqual([
      { variante_id: 'v-pizza', receta_id: 'r1', costo: 3700 },
    ]);
  });

  it('no suma caja a lo que no es pizza', () => {
    const r = calcularCostos({
      insumos,
      subrecetas,
      recetas: [receta('r2', 'v-bebida', [{ insumo: 'i-queso', g: 10 }])],
      variantes,
    });
    expect(r.variantes[0].costo).toBe(200);
  });

  it('una receta con un insumo sin costo no pisa el costo de su variante', () => {
    const r = calcularCostos({
      insumos,
      subrecetas,
      recetas: [
        receta('r3', 'v-pizza', [
          { insumo: 'i-queso', g: 100 },
          { insumo: 'i-pina', g: 40 },
        ]),
      ],
      variantes,
    });
    expect(r.recetas.get('r3')).toBe(2000);
    expect(r.variantes).toEqual([]);
    expect(r.incompletas).toEqual([{ receta_id: 'r3', nombre: 'r3' }]);
  });

  it('ignora las recetas inactivas y las sin componentes', () => {
    const r = calcularCostos({
      insumos,
      subrecetas,
      recetas: [
        receta('r4', 'v-bebida', [{ insumo: 'i-queso', g: 1 }], false),
        receta('r5', 'v-bebida', []),
      ],
      variantes,
    });
    expect(r.variantes).toEqual([]);
    expect(r.incompletas).toEqual([{ receta_id: 'r5', nombre: 'r5' }]);
  });
});
