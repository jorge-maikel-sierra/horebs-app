import { NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import { EntregasChatService } from './entregas-chat.service';

function crear(tablas: Map<string, unknown>) {
  const consulta = (tabla: string) => {
    const valor = tablas.get(tabla) ?? [];
    const c = {
      select: () => c,
      eq: () => c,
      in: () => c,
      order: () => c,
      limit: () => c,
      returns: () => c,
      maybeSingle: () =>
        Promise.resolve({
          data: Array.isArray(valor) ? (valor[0] as unknown) : valor,
          error: null,
        }),
      then: (r: (v: unknown) => unknown) => r({ data: valor, error: null }),
    };
    return c;
  };
  return new EntregasChatService({
    getClient: () => ({ from: (t: string) => consulta(t) }),
  } as unknown as SupabaseService);
}

describe('EntregasChatService', () => {
  it('conversación inexistente: 404', async () => {
    await expect(
      crear(new Map([['conversaciones_bot', []]])).consultar('x'),
    ).rejects.toThrow(NotFoundException);
  });

  it('Messenger no tiene palomitas', async () => {
    const s = crear(
      new Map([
        [
          'conversaciones_bot',
          [{ canal: 'messenger', identificador_externo: '123' }],
        ],
      ]),
    );
    expect(await s.consultar('c1')).toEqual([]);
  });

  it('une cada mensaje saliente con su estado', async () => {
    const s = crear(
      new Map<string, unknown>([
        [
          'conversaciones_bot',
          [{ canal: 'whatsapp', identificador_externo: '573148234968' }],
        ],
        [
          'mensajes_conversacion',
          [{ id: 'm1', created_at: '2026-12-10T22:00:02Z' }],
        ],
        [
          'comunicaciones_log',
          [
            {
              id: 'l1',
              created_at: '2026-12-10T22:00:03Z',
              enviado_en: '2026-12-10T22:00:03Z',
              estado: 'entregado',
              fallo_detalle: null,
            },
          ],
        ],
      ]),
    );
    expect(await s.consultar('c1')).toEqual([
      { mensaje_id: 'm1', estado: 'entregado', fallo_detalle: null },
    ]);
  });
});
