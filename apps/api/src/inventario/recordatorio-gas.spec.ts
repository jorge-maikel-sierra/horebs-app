import { armarRecordatorioGas } from './recordatorio-gas';

describe('armarRecordatorioGas', () => {
  it('con reserva dice cuántas hay', () => {
    const r = armarRecordatorioGas(3);
    expect(r.texto).toContain('3 bombonas: una en uso y 2 bombonas de reserva');
    expect(r.push.url).toBe('/admin/inventario');
    expect(r.html).toContain(r.texto);
  });

  it('con una sola avisa que no hay reserva', () => {
    expect(armarRecordatorioGas(1).texto).toContain('no hay reserva');
  });

  it('sin ninguna también pide comprar', () => {
    expect(armarRecordatorioGas(0).texto).toContain('quedan 0 bombonas');
  });
});
