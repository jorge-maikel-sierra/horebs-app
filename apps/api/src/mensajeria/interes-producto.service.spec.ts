import type { SupabaseService } from '../supabase/supabase.service';
import { InteresProductoService } from './interes-producto.service';

function crear(conteos: Record<string, number>) {
  const porTabla = new Map(Object.entries(conteos));
  const cliente = {
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.gte = () =>
        Promise.resolve({ count: porTabla.get(tabla) ?? 0, error: null });
      return q;
    },
  };
  return new InteresProductoService({
    getClient: () => cliente,
  } as unknown as SupabaseService);
}

describe('InteresProductoService.atendidoDesde', () => {
  const DESDE = '2026-11-18T21:00:00.000Z';

  it('sin pedido ni mensaje del equipo, todavía no lo atendieron', async () => {
    await expect(crear({}).atendidoDesde('cv-1', DESDE)).resolves.toBe(false);
  });

  it('si una persona del equipo ya le escribió, cuenta como atendido', async () => {
    await expect(
      crear({ mensajes_conversacion: 3 }).atendidoDesde('cv-1', DESDE),
    ).resolves.toBe(true);
  });

  it('si pidió por el bot, también', async () => {
    await expect(
      crear({ pedidos: 1 }).atendidoDesde('cv-1', DESDE),
    ).resolves.toBe(true);
  });
});

describe('InteresProductoService.marcarCarrito', () => {
  it('solo escribe carrito_en si el chat todavía no lo tenía', async () => {
    const filtros: [string, unknown][] = [];
    let datos: Record<string, unknown> = {};
    const q = {
      update: (d: Record<string, unknown>) => {
        datos = d;
        return q;
      },
      eq: (c: string, v: unknown) => {
        filtros.push([c, v]);
        return q;
      },
      is: (c: string, v: unknown) => {
        filtros.push([c, v]);
        return Promise.resolve({ error: null });
      },
    };
    const servicio = new InteresProductoService({
      getClient: () => ({ from: () => q }),
    } as unknown as SupabaseService);

    await servicio.marcarCarrito('cv-1');

    expect(typeof datos.carrito_en).toBe('string');
    expect(filtros).toEqual([
      ['id', 'cv-1'],
      ['carrito_en', null],
    ]);
  });
});
