import { NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import { ActividadClienteService } from './actividad.service';

interface Resultado {
  data: unknown;
  error: { message: string } | null;
}

/** Cada tabla devuelve su respuesta; los filtros `in`/`or` se anotan para comprobar qué se pidió. */
function crearSupabase(tablas: Map<string, unknown>, filtros: string[]) {
  const consulta = (tabla: string) => {
    const valor = tablas.get(tabla) ?? [];
    const resultado: Resultado = { data: valor, error: null };
    const c = {
      select: () => c,
      order: () => c,
      limit: () => c,
      returns: () => c,
      eq: () => c,
      lt: () => c,
      in: (...args: unknown[]) => {
        filtros.push(`${tabla}.in:${JSON.stringify(args)}`);
        return c;
      },
      or: (...args: unknown[]) => {
        filtros.push(`${tabla}.or:${JSON.stringify(args)}`);
        return c;
      },
      maybeSingle: () =>
        Promise.resolve({
          data: Array.isArray(valor) ? (valor[0] as unknown) : valor,
          error: null,
        }),
      then: (resolver: (v: Resultado) => unknown) => resolver(resultado),
    };
    return c;
  };
  return {
    getClient: () => ({ from: (tabla: string) => consulta(tabla) }),
  } as unknown as SupabaseService;
}

describe('ActividadClienteService', () => {
  it('cliente inexistente: 404', async () => {
    const servicio = new ActividadClienteService(
      crearSupabase(new Map([['clientes', null]]), []),
    );
    await expect(servicio.consultar('c', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('junta chat, plantilla, pedido y anuncio en una sola línea de tiempo', async () => {
    const filtros: string[] = [];
    const servicio = new ActividadClienteService(
      crearSupabase(
        new Map(
          Object.entries({
            clientes: [{ telefono: '3148234968' }],
            pedidos: [
              {
                id: 'p1',
                canal: 'whatsapp_bot',
                estado: 'entregado',
                total: 45000,
                created_at: '2026-12-10T22:00:00Z',
                pagado_en: null,
                pago_estado: null,
                comprobante_recibido_en: null,
                recompra_enviada_en: null,
                origen_fuente: null,
                origen_anuncio_id: null,
                origen_ref: null,
                conversacion_id: null,
              },
            ],
            conversaciones_bot: [
              {
                id: 'c1',
                canal: 'whatsapp',
                estado: 'bot',
                ultima_interaccion: '2026-12-10T22:00:00Z',
                origen_fuente: 'ad',
                origen_anuncio_id: 'A1',
                origen_titulo: 'Pizza 2x1',
                origen_capturado_en: '2026-12-10T21:00:00Z',
                derivado_en: null,
                seguimiento_etapa: null,
                seguimiento_enviado_en: null,
                oferta_enviada_en: null,
              },
            ],
            mensajes_conversacion: [
              {
                id: 'm1',
                conversacion_id: 'c1',
                direccion: 'entrante',
                texto: 'hola',
                created_at: '2026-12-10T21:30:00Z',
                media_tipo: null,
                autor_usuario_id: null,
              },
            ],
            envios_plantilla: [
              {
                id: 'e1',
                clave: 'k',
                plantilla: 'reactivacion',
                telefono: '573148234968',
                estado: 'enviado',
                error: null,
                enviado_en: '2026-12-01T10:00:00Z',
                entregado_en: '2026-12-01T10:00:05Z',
                leido_en: null,
                fallo_detalle: null,
              },
            ],
            contactos_sin_promociones: [{ telefono: '573148234968' }],
          }),
        ),
        filtros,
      ),
    );

    const r = await servicio.consultar('cli', {});

    expect(r.eventos.map((e) => e.id)).toEqual([
      'pedido:p1',
      'msg:m1',
      'conv-anuncio:c1',
      'plantilla:e1',
    ]);
    expect(r.eventos.find((e) => e.id === 'plantilla:e1')?.estado).toBe(
      'entregado',
    );
    expect(r.anuncios).toHaveLength(1);
    expect(r.conversaciones).toHaveLength(1);
    expect(r.sin_promociones).toBe(true);
    expect(r.siguiente).toBeNull();
    // Busca el chat por las dos formas del número.
    expect(filtros.join('|')).toContain(
      'identificador_externo.in.(3148234968,573148234968)',
    );
  });

  it('con limit pequeño devuelve cursor para la página anterior', async () => {
    const mensajes = [1, 2, 3].map((n) => ({
      id: `m${n}`,
      conversacion_id: 'c1',
      direccion: 'entrante',
      texto: 't',
      created_at: `2026-12-1${n}T10:00:00Z`,
      media_tipo: null,
      autor_usuario_id: null,
    }));
    const servicio = new ActividadClienteService(
      crearSupabase(
        new Map(
          Object.entries({
            clientes: [{ telefono: '3148234968' }],
            conversaciones_bot: [
              {
                id: 'c1',
                canal: 'whatsapp',
                estado: 'bot',
                ultima_interaccion: 'x',
              },
            ],
            mensajes_conversacion: mensajes,
          }),
        ),
        [],
      ),
    );
    const r = await servicio.consultar('cli', { limit: 2 });
    expect(r.eventos).toHaveLength(2);
    expect(r.siguiente).toBe(r.eventos[1].ocurrio_en);
  });

  it('une el estado de entrega con el mensaje que lo originó y no lo repite aparte', async () => {
    const servicio = new ActividadClienteService(
      crearSupabase(
        new Map(
          Object.entries({
            clientes: [{ telefono: '3148234968' }],
            conversaciones_bot: [
              {
                id: 'c1',
                canal: 'whatsapp',
                estado: 'bot',
                ultima_interaccion: 'x',
              },
            ],
            mensajes_conversacion: [
              {
                id: 'm1',
                conversacion_id: 'c1',
                direccion: 'saliente_bot',
                texto: 'Hola',
                created_at: '2026-12-10T22:00:02Z',
                media_tipo: null,
                autor_usuario_id: null,
              },
            ],
            comunicaciones_log: [
              {
                id: 'l1',
                id_externo: 'w1',
                estado: 'leido',
                created_at: '2026-12-10T22:00:03Z',
                enviado_en: '2026-12-10T22:00:03Z',
                fallo_detalle: null,
                categoria: 'service',
              },
              {
                id: 'l2',
                id_externo: 'w2',
                estado: 'fallido',
                created_at: '2026-12-10T20:00:00Z',
                enviado_en: '2026-12-10T20:00:00Z',
                fallo_detalle: 'Número inválido',
                categoria: null,
              },
            ],
          }),
        ),
        [],
      ),
    );
    const r = await servicio.consultar('cli', {});
    expect(r.eventos.find((e) => e.id === 'msg:m1')?.estado).toBe('leido');
    expect(r.eventos.map((e) => e.id)).toEqual(['msg:m1', 'entrega:l2']);
  });
});
