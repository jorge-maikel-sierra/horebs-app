import { parsearEstadosWhatsapp } from './estados-whatsapp';

const payload = (statuses: unknown[]) => ({
  entry: [{ changes: [{ value: { statuses } }] }],
});

describe('parsearEstadosWhatsapp', () => {
  it('traduce los cuatro estados, con teléfono y categoría de cobro', () => {
    const r = parsearEstadosWhatsapp(
      payload([
        {
          id: 'wamid.1',
          status: 'sent',
          timestamp: '1766064000',
          recipient_id: '573148234968',
          pricing: { billable: true, category: 'marketing' },
        },
        {
          id: 'wamid.1',
          status: 'delivered',
          timestamp: '1766064005',
          recipient_id: '573148234968',
        },
        {
          id: 'wamid.1',
          status: 'read',
          timestamp: '1766064100',
          recipient_id: '573148234968',
        },
        {
          id: 'wamid.2',
          status: 'failed',
          timestamp: '1766064000',
          recipient_id: '573000000000',
          errors: [{ code: 131026, title: 'Message undeliverable' }],
        },
      ]),
    );
    expect(r.map((x) => x.estado)).toEqual([
      'enviado',
      'entregado',
      'leido',
      'fallido',
    ]);
    expect(r[0]).toMatchObject({
      idExterno: 'wamid.1',
      telefono: '573148234968',
      categoria: 'marketing',
      facturable: true,
    });
    expect(r[0].fecha.toISOString()).toBe('2025-12-18T13:20:00.000Z');
    expect(r[3]).toMatchObject({
      falloCodigo: 131026,
      falloDetalle: 'Message undeliverable',
    });
  });

  it('ignora estados sin id o desconocidos y payloads vacíos', () => {
    expect(
      parsearEstadosWhatsapp(
        payload([{ status: 'sent' }, { id: 'x', status: 'played' }]),
      ),
    ).toEqual([]);
    expect(parsearEstadosWhatsapp({})).toEqual([]);
  });
});
