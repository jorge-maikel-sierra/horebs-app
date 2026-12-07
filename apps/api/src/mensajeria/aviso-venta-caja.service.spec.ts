import type { SupabaseService } from '../supabase/supabase.service';
import { AvisoVentaCajaService } from './aviso-venta-caja.service';
import type { ConversacionesService } from './conversaciones.service';
import type { MetaGraphService } from './meta-graph.service';

const HORA_MS = 60 * 60 * 1000;
const VENTA = {
  id: 'abcd1234-0000-0000-0000-000000000000',
  modalidad: 'domicilio',
  origen_venta: 'whatsapp',
};

function armar(ultimaInteraccion: Date | null) {
  const is = jest.fn().mockResolvedValue({ error: null });
  const eq = jest.fn().mockReturnValue({ is });
  const update = jest.fn().mockReturnValue({ eq });
  const supabase = {
    getClient: () => ({ from: jest.fn().mockReturnValue({ update }) }),
  };
  const conversaciones = {
    obtenerVentana: jest
      .fn()
      .mockResolvedValue(
        ultimaInteraccion
          ? { conversacionId: 'conv-1', estado: 'derivado', ultimaInteraccion }
          : null,
      ),
    registrarMensaje: jest.fn().mockResolvedValue(undefined),
  };
  const metaGraph = {
    enviarMensajeSesion: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new AvisoVentaCajaService(
    supabase as unknown as SupabaseService,
    conversaciones as unknown as ConversacionesService,
    metaGraph as unknown as MetaGraphService,
  );
  return { servicio, update, is, conversaciones, metaGraph };
}

const esperar = (): Promise<void> => new Promise((r) => setImmediate(r));

describe('AvisoVentaCajaService', () => {
  it('liga la venta al chat del bot y le confirma al cliente por ahí', async () => {
    const t = armar(new Date(Date.now() - HORA_MS));
    t.servicio.avisar(VENTA, '3187592616');
    await esperar();

    expect(t.conversaciones.obtenerVentana).toHaveBeenCalledWith(
      'whatsapp',
      '573187592616',
    );
    expect(t.update).toHaveBeenCalledWith({ conversacion_id: 'conv-1' });
    expect(t.is).toHaveBeenCalledWith('conversacion_id', null);
    expect(t.metaGraph.enviarMensajeSesion).toHaveBeenCalledWith(
      'whatsapp',
      '573187592616',
      expect.stringContaining('Quedó registrado'),
    );
    expect(t.conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      expect.any(String),
    );
  });

  it('sin chat en las últimas 24 h no liga ni escribe', async () => {
    const t = armar(new Date(Date.now() - 25 * HORA_MS));
    t.servicio.avisar(VENTA, '3187592616');
    await esperar();
    expect(t.update).not.toHaveBeenCalled();
    expect(t.metaGraph.enviarMensajeSesion).not.toHaveBeenCalled();
  });

  it('sin chat con el bot no hace nada', async () => {
    const t = armar(null);
    t.servicio.avisar(VENTA, '3187592616');
    await esperar();
    expect(t.metaGraph.enviarMensajeSesion).not.toHaveBeenCalled();
  });

  it('una venta de mostrador o sin teléfono ni busca el chat', async () => {
    const t = armar(new Date());
    t.servicio.avisar({ ...VENTA, origen_venta: 'mostrador' }, '3187592616');
    t.servicio.avisar(VENTA, null);
    await esperar();
    expect(t.conversaciones.obtenerVentana).not.toHaveBeenCalled();
  });
});
