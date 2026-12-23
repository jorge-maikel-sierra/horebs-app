import { PEDIDO_ADMIN_SELECT } from './pedidos-admin.tipos';

describe('PEDIDO_ADMIN_SELECT', () => {
  it('desambigua items_pedido → variantes_producto (hay dos llaves: variante y variante_mitad)', () => {
    expect(PEDIDO_ADMIN_SELECT).toContain(
      'variantes_producto!items_pedido_variante_id_fkey(',
    );
  });
});
