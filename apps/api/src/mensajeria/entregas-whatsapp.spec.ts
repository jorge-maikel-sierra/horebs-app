import {
  CODIGO_NO_ENTREGABLE,
  columnasDeEntrega,
  parsearEntregasWhatsapp,
} from './entregas-whatsapp';

function payload(statuses: unknown[]) {
  return { entry: [{ changes: [{ value: { statuses } }] }] } as Parameters<
    typeof parsearEntregasWhatsapp
  >[0];
}

describe('parsearEntregasWhatsapp', () => {
  it('lee entregado, leído y fallido, e ignora "sent"', () => {
    const entregas = parsearEntregasWhatsapp(
      payload([
        { id: 'wamid.1', status: 'sent', timestamp: '1765300000' },
        { id: 'wamid.1', status: 'delivered', timestamp: '1765300000' },
        { id: 'wamid.2', status: 'read', timestamp: '1765300060' },
        {
          id: 'wamid.3',
          status: 'failed',
          timestamp: '1765300120',
          errors: [
            {
              code: CODIGO_NO_ENTREGABLE,
              title: 'Message undeliverable.',
              error_data: { details: 'No es usuario de WhatsApp' },
            },
          ],
        },
      ]),
    );
    expect(entregas.map((e) => [e.mensajeId, e.estado])).toEqual([
      ['wamid.1', 'entregado'],
      ['wamid.2', 'leido'],
      ['wamid.3', 'fallido'],
    ]);
    expect(entregas[0].fecha.toISOString()).toBe('2025-12-09T17:06:40.000Z');
    expect(entregas[2]).toMatchObject({
      codigo: CODIGO_NO_ENTREGABLE,
      detalle: 'No es usuario de WhatsApp',
    });
  });

  it('un payload de mensajes sin statuses no trae entregas', () => {
    expect(parsearEntregasWhatsapp({ entry: [{ changes: [{}] }] })).toEqual([]);
    expect(parsearEntregasWhatsapp({})).toEqual([]);
  });

  it('ignora estados sin id', () => {
    expect(parsearEntregasWhatsapp(payload([{ status: 'read' }]))).toEqual([]);
  });
});

describe('columnasDeEntrega', () => {
  const fecha = new Date('2026-12-09T22:30:00Z');

  it('cada estado escribe su propia columna', () => {
    const base = { mensajeId: 'w', fecha, codigo: null, detalle: null };
    expect(columnasDeEntrega({ ...base, estado: 'entregado' })).toEqual({
      columna: 'entregado_en',
      valores: { entregado_en: fecha.toISOString() },
    });
    expect(columnasDeEntrega({ ...base, estado: 'leido' })).toEqual({
      columna: 'leido_en',
      valores: { leido_en: fecha.toISOString() },
    });
    expect(
      columnasDeEntrega({
        ...base,
        estado: 'fallido',
        codigo: 131049,
        detalle: 'límite',
      }),
    ).toEqual({
      columna: 'fallo_codigo',
      valores: { fallo_codigo: 131049, fallo_detalle: 'límite' },
    });
  });
});
