import type { SupabaseService } from '../supabase/supabase.service';
import type { ConversacionesService } from './conversaciones.service';
import { RetornoAlBotService } from './retorno-al-bot.service';

const AHORA = new Date('2026-12-04T01:00:00.000Z');
const hace = (minutos: number): string =>
  new Date(AHORA.getTime() - minutos * 60_000).toISOString();

function crear(mensajesPorId: Record<string, unknown[]>) {
  const consulta = (tabla: string) => {
    const q = {
      filtroId: '',
      select: () => q,
      eq: (columna: string, valor: string) => {
        if (columna === 'conversacion_id') q.filtroId = valor;
        return q;
      },
      order: () => q,
      limit: () => q,
      returns: () =>
        Promise.resolve(
          tabla === 'conversaciones_bot'
            ? {
                data: Object.keys(mensajesPorId).map((id) => ({ id })),
                error: null,
              }
            : { data: mensajesPorId[q.filtroId], error: null },
        ),
    };
    return q;
  };
  const supabase = { getClient: () => ({ from: consulta }) };
  const conversaciones = {
    actualizarEstadoManual: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new RetornoAlBotService(
    supabase as unknown as SupabaseService,
    conversaciones as unknown as ConversacionesService,
  );
  return { servicio, conversaciones };
}

describe('RetornoAlBotService', () => {
  it('devuelve al bot solo los chats atendidos que quedaron quietos', async () => {
    const { servicio, conversaciones } = crear({
      quieto: [
        { direccion: 'entrante', created_at: hace(35) },
        { direccion: 'saliente_humano', created_at: hace(36) },
      ],
      activo: [{ direccion: 'saliente_humano', created_at: hace(2) }],
      sinAtender: [{ direccion: 'entrante', created_at: hace(50) }],
    });

    await servicio.ejecutar(AHORA);

    expect(conversaciones.actualizarEstadoManual).toHaveBeenCalledTimes(1);
    expect(conversaciones.actualizarEstadoManual).toHaveBeenCalledWith(
      'quieto',
      'bot',
    );
  });
});
