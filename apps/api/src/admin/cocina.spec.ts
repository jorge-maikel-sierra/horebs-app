import { mapPedidoCocina, type FilaPedidoCocina } from './cocina';

function fila(parcial: Partial<FilaPedidoCocina> = {}): FilaPedidoCocina {
  return {
    id: '1a2b3c4d-0000-4000-8000-000000000000',
    modalidad: 'domicilio',
    estado: 'confirmado',
    notas: null,
    created_at: '2026-12-01T23:00:00.000Z',
    programado_para: null,
    clientes: { nombre: 'Ana', apellido: 'Pérez' },
    items_pedido: [],
    ...parcial,
  };
}

describe('mapPedidoCocina', () => {
  it('arma el número corto y el nombre del cliente', () => {
    const p = mapPedidoCocina(fila());
    expect(p.numero).toBe('1a2b3c4d');
    expect(p.cliente).toBe('Ana Pérez');
  });

  it('trae los ingredientes del producto y la variante', () => {
    const p = mapPedidoCocina(
      fila({
        items_pedido: [
          {
            cantidad: 2,
            nombre_personalizado: null,
            variantes_producto: {
              nombre: 'Mediana',
              productos: {
                nombre: 'Pizza Hawaiana',
                ingredientes: ['jamón', 'piña'],
              },
            },
          },
        ],
      }),
    );
    expect(p.items).toEqual([
      {
        cantidad: 2,
        producto: 'Pizza Hawaiana',
        variante: 'Mediana',
        ingredientes: ['jamón', 'piña'],
        es_adicional: false,
      },
    ]);
  });

  it('marca los adicionales y les quita el prefijo', () => {
    const p = mapPedidoCocina(
      fila({
        items_pedido: [
          {
            cantidad: 1,
            nombre_personalizado: null,
            variantes_producto: {
              nombre: 'Grande',
              productos: { nombre: 'Adicional: Piña', ingredientes: [] },
            },
          },
        ],
      }),
    );
    expect(p.items[0]).toMatchObject({ producto: 'Piña', es_adicional: true });
  });

  it('usa el nombre personalizado si la línea no tiene variante', () => {
    const p = mapPedidoCocina(
      fila({
        clientes: null,
        items_pedido: [
          {
            cantidad: 1,
            nombre_personalizado: 'Pizza especial',
            variantes_producto: null,
          },
        ],
      }),
    );
    expect(p.cliente).toBe('');
    expect(p.items[0]).toMatchObject({
      producto: 'Pizza especial',
      variante: '',
      ingredientes: [],
    });
  });
});
