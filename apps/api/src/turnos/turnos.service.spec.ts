import type { SupabaseService } from '../supabase/supabase.service';
import { TurnosService } from './turnos.service';

function cadena(resultado: unknown) {
  const q = {
    select: jest.fn(),
    eq: jest.fn(),
    order: jest.fn(),
    limit: jest.fn(),
    not: jest.fn(),
    or: jest.fn(),
    returns: jest.fn().mockResolvedValue(resultado),
    maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
  };
  for (const f of [q.select, q.eq, q.order, q.limit, q.not, q.or])
    f.mockReturnValue(q);
  return q;
}

describe('TurnosService.listarCierres', () => {
  it('calcula esperado y diferencia de cada cierre con sus pedidos', async () => {
    const turnos = cadena({
      data: [
        {
          id: 't1',
          monto_inicial: 12000,
          abierto_en: '2026-12-10T11:00:00Z',
          cerrado_en: '2026-12-11T04:00:00Z',
          monto_final_contado: 40000,
          estado: 'cerrado',
        },
      ],
      error: null,
    });
    const pedidos = cadena({
      data: [
        {
          canal: 'pos',
          metodo_pago: 'efectivo',
          total: 30000,
          modalidad: 'local',
        },
      ],
      error: null,
    });
    const configuracion = cadena({ data: null, error: null });
    const supabase = {
      getClient: () => ({
        from: (t: string) =>
          t === 'turnos' ? turnos : t === 'pedidos' ? pedidos : configuracion,
      }),
    } as unknown as SupabaseService;

    const [cierre] = await new TurnosService(supabase).listarCierres();

    expect(cierre.monto_esperado_efectivo).toBe(42000);
    expect(cierre.diferencia_caja).toBe(-2000);
  });
});
