import type { SupabaseService } from '../supabase/supabase.service';
import { ComunicacionesLogService } from './comunicaciones-log.service';
import type { EstadoMensajeWhatsapp } from './estados-whatsapp';

const estado = (
  extra: Partial<EstadoMensajeWhatsapp> = {},
): EstadoMensajeWhatsapp => ({
  idExterno: 'wamid.1',
  telefono: '573148234968',
  estado: 'entregado',
  fecha: new Date('2026-12-18T13:00:00Z'),
  falloCodigo: null,
  falloDetalle: null,
  categoria: null,
  facturable: null,
  ...extra,
});

function crear(error: { message: string } | null = null) {
  const llamadas: { nombre: string; args: Record<string, unknown> }[] = [];
  const supabase = {
    getClient: () => ({
      rpc: (nombre: string, args: Record<string, unknown>) => {
        llamadas.push({ nombre, args });
        return Promise.resolve({ error });
      },
    }),
  } as unknown as SupabaseService;
  return { servicio: new ComunicacionesLogService(supabase), llamadas };
}

describe('ComunicacionesLogService', () => {
  it('manda cada estado a la función de la base, en orden', async () => {
    const { servicio, llamadas } = crear();
    await servicio.registrarEstados([
      estado({ estado: 'enviado' }),
      estado({ estado: 'leido' }),
    ]);
    expect(llamadas.map((l) => l.nombre)).toEqual([
      'registrar_estado_comunicacion',
      'registrar_estado_comunicacion',
    ]);
    expect(llamadas.map((l) => l.args.p_estado)).toEqual(['enviado', 'leido']);
    expect(llamadas[0].args.p_fecha).toBe('2026-12-18T13:00:00.000Z');
  });

  it('un error de base se traduce con errorDeBase', async () => {
    const { servicio } = crear({ message: 'caído' });
    await expect(servicio.registrarEstados([estado()])).rejects.toBeDefined();
  });

  it('en segundo plano no lanza aunque la base falle', async () => {
    const { servicio } = crear({ message: 'caído' });
    expect(() =>
      servicio.registrarEstadosEnSegundoPlano([estado()]),
    ).not.toThrow();
    await new Promise((r) => setImmediate(r));
  });

  it('sin estados no toca la base', () => {
    const { servicio, llamadas } = crear();
    servicio.registrarEstadosEnSegundoPlano([]);
    expect(llamadas).toHaveLength(0);
  });
});
