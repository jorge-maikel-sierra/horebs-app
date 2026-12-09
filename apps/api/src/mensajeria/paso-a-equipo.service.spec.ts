import { MENSAJE_DERIVACION } from './aviso-equipo.service';
import type { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { DerivacionBotService } from './derivacion-bot.service';
import { PasoAEquipoService } from './paso-a-equipo.service';

const CTX: ContextoCheckout = {
  canal: 'whatsapp',
  identificadorExterno: '573157861208',
  conversacionId: 'cv-1',
  mensajeId: 'wamid.1',
};

function crear(ultimosBot: string[]) {
  const derivacion = { derivar: jest.fn().mockResolvedValue('ok') };
  const envios = {
    texto: jest.fn().mockResolvedValue(undefined),
    ultimosMensajesBot: jest.fn().mockResolvedValue(ultimosBot),
  };
  const servicio = new PasoAEquipoService(
    derivacion as unknown as DerivacionBotService,
    envios as unknown as CheckoutEnviosService,
  );
  return { servicio, derivacion, envios };
}

describe('PasoAEquipoService.derivar', () => {
  // 7:30 p.m. en Bogotá: el equipo está, no hay aviso de horario.
  beforeEach(() =>
    jest.useFakeTimers({ now: new Date('2026-12-09T00:30:00.000Z') }),
  );
  afterEach(() => jest.useRealTimers());

  it('pasa el chat y se lo dice al cliente', async () => {
    const { servicio, derivacion, envios } = crear(['¿Cómo lo quieres?']);
    await servicio.derivar(CTX);
    expect(derivacion.derivar).toHaveBeenCalled();
    expect(envios.texto).toHaveBeenCalledWith(CTX, MENSAJE_DERIVACION);
  });

  it('no repite el aviso tras cada "Ok" mientras lo atiende una persona (8 dic 2026)', async () => {
    const { servicio, derivacion, envios } = crear([MENSAJE_DERIVACION]);
    await servicio.derivar(CTX);
    expect(derivacion.derivar).toHaveBeenCalled();
    expect(envios.texto).not.toHaveBeenCalled();
  });
});
