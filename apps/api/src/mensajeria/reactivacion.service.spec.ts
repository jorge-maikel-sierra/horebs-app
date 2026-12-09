import type { SupabaseService } from '../supabase/supabase.service';
import type { AvisoEquipoService } from './aviso-equipo.service';
import type { CalidadNumero } from './calidad-numero';
import type { PlantillasWhatsappService } from './plantillas-whatsapp.service';
import type { ReactivacionDatosService } from './reactivacion-datos.service';
import { ReactivacionService } from './reactivacion.service';

function crear(calidad: CalidadNumero | null) {
  const eq = jest.fn(() => Promise.resolve({ error: null }));
  const update = jest.fn(() => ({ eq }));
  const supabase = {
    getClient: () => ({ from: () => ({ update }) }),
  } as unknown as SupabaseService;
  const datos = {
    calidadNumero: jest.fn(() => Promise.resolve(calidad)),
  } as unknown as ReactivacionDatosService;
  const notificarTexto = jest.fn();
  const avisos = { notificarTexto } as unknown as AvisoEquipoService;
  const servicio = new ReactivacionService(
    supabase,
    {} as PlantillasWhatsappService,
    datos,
    avisos,
  );
  return { servicio, update, eq, notificarTexto };
}

describe('ReactivacionService.numeroSano', () => {
  it('con el número en verde deja enviar y no toca nada', async () => {
    const { servicio, update, notificarTexto } = crear('GREEN');
    await expect(servicio.numeroSano()).resolves.toBe(true);
    expect(update).not.toHaveBeenCalled();
    expect(notificarTexto).not.toHaveBeenCalled();
  });

  it('si baja a amarillo apaga la reactivación y avisa al equipo', async () => {
    const { servicio, update, eq, notificarTexto } = crear('YELLOW');
    await expect(servicio.numeroSano()).resolves.toBe(false);
    expect(update).toHaveBeenCalledWith({ valor: 'false' });
    expect(eq).toHaveBeenCalledWith('clave', 'reactivacion_activa');
    expect(notificarTexto).toHaveBeenCalledWith(
      expect.objectContaining({
        asunto: 'Reactivación pausada por la calidad del número',
      }),
    );
  });

  it('si no se puede leer la calidad, salta la tanda sin apagar', async () => {
    const { servicio, update, notificarTexto } = crear(null);
    await expect(servicio.numeroSano()).resolves.toBe(false);
    expect(update).not.toHaveBeenCalled();
    expect(notificarTexto).not.toHaveBeenCalled();
  });
});
