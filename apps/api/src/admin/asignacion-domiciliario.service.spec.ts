import { ConflictException } from '@nestjs/common';
import type { MailService } from '../mail/mail.service';
import type { SupabaseService } from '../supabase/supabase.service';
import { validarObjeto } from '../common/validacion';
import { ESQUEMA_ASIGNAR_DOMICILIARIO } from './esquemas';
import { AsignacionDomiciliarioService } from './asignacion-domiciliario.service';
import type { CorreosDomiciliariosService } from './correos-domiciliarios.service';

const FILA = {
  id: 'p-1',
  canal: 'pos',
  modalidad: 'domicilio',
  direccion_entrega: 'Calle 1',
  costo_domicilio: 5000,
  metodo_pago: 'efectivo',
  estado: 'confirmado',
  stock_status: 'ok',
  total: 35000,
  created_at: 'hoy',
  domiciliario: null,
  clientes: { id: 'c', nombre: 'Ana', telefono: '300' },
  items_pedido: [],
};

function crear(
  actual: object,
  activo = true,
  lista: {
    id: string;
    correo: string;
    nombre: string | null;
    activo: boolean;
  }[] = [],
) {
  const consulta = {
    select: jest.fn(),
    eq: jest.fn(),
    update: jest.fn(),
    maybeSingle: jest.fn().mockResolvedValue({ data: actual, error: null }),
    single: jest.fn().mockResolvedValue({
      data: { ...FILA, domiciliario: 'Luis' },
      error: null,
    }),
  };
  for (const f of [consulta.select, consulta.eq, consulta.update])
    f.mockReturnValue(consulta);
  const mail = { enviarNotificacionDomicilio: jest.fn() };
  const correos = {
    listar: jest.fn().mockResolvedValue(lista),
    obtener: jest.fn().mockResolvedValue({
      id: 'd-1',
      correo: 'luis@horebs.co',
      nombre: 'Luis',
      activo,
    }),
  };
  const servicio = new AsignacionDomiciliarioService(
    {
      getClient: () => ({ from: () => consulta }),
    } as unknown as SupabaseService,
    mail as unknown as MailService,
    correos as unknown as CorreosDomiciliariosService,
  );
  return { servicio, mail, consulta };
}

describe('AsignacionDomiciliarioService', () => {
  it('al asignar guarda el nombre y manda el correo solo a ese domiciliario', async () => {
    const { servicio, mail, consulta } = crear(FILA);

    const pedido = await servicio.asignar('p-1', 'd-1');

    expect(consulta.update).toHaveBeenCalledWith({ domiciliario: 'Luis' });
    expect(pedido.domiciliario).toBe('Luis');
    expect(mail.enviarNotificacionDomicilio).toHaveBeenCalledWith(
      expect.objectContaining({
        pedidoId: 'p-1',
        destinatario: 'luis@horebs.co',
      }),
    );
  });

  it('asignar al mismo domiciliario otra vez no repite el correo', async () => {
    const { servicio, mail } = crear({ ...FILA, domiciliario: 'Luis' });
    await servicio.asignar('p-1', 'd-1');
    expect(mail.enviarNotificacionDomicilio).not.toHaveBeenCalled();
  });

  it('un domiciliario deshabilitado es 409 y no manda nada', async () => {
    const { servicio, mail } = crear(FILA, false);
    await expect(servicio.asignar('p-1', 'd-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mail.enviarNotificacionDomicilio).not.toHaveBeenCalled();
  });

  it('quitar al domiciliario no manda correo', async () => {
    const { servicio, mail, consulta } = crear({
      ...FILA,
      domiciliario: 'Luis',
    });
    await servicio.asignar('p-1', null);
    expect(consulta.update).toHaveBeenCalledWith({ domiciliario: null });
    expect(mail.enviarNotificacionDomicilio).not.toHaveBeenCalled();
  });
});

describe('AsignacionDomiciliarioService.asignarSiHayUno', () => {
  const luis = {
    id: 'd-1',
    correo: 'luis@horebs.co',
    nombre: 'Luis',
    activo: true,
  };
  const ana = {
    id: 'd-2',
    correo: 'ana@horebs.co',
    nombre: 'Ana',
    activo: true,
  };
  const esperar = () => new Promise((r) => setImmediate(r));

  it('con un solo domiciliario activo se lo asigna y le manda el correo', async () => {
    const { servicio, mail, consulta } = crear(FILA, true, [
      luis,
      { ...ana, activo: false },
    ]);
    servicio.asignarSiHayUno('p-1');
    await esperar();
    expect(consulta.update).toHaveBeenCalledWith({ domiciliario: 'Luis' });
    expect(mail.enviarNotificacionDomicilio).toHaveBeenCalledTimes(1);
  });

  it('con dos o más activos no asigna: lo hace quien atiende la caja', async () => {
    const { servicio, mail, consulta } = crear(FILA, true, [luis, ana]);
    servicio.asignarSiHayUno('p-1');
    await esperar();
    expect(consulta.update).not.toHaveBeenCalled();
    expect(mail.enviarNotificacionDomicilio).not.toHaveBeenCalled();
  });

  it('sin ningún activo no hace nada', async () => {
    const { servicio, consulta } = crear(FILA, true, []);
    servicio.asignarSiHayUno('p-1');
    await esperar();
    expect(consulta.update).not.toHaveBeenCalled();
  });

  it('no toca un domicilio que ya tiene domiciliario ni un pedido que no es domicilio', async () => {
    const a = crear({ ...FILA, domiciliario: 'Ana' }, true, [luis]);
    a.servicio.asignarSiHayUno('p-1');
    const b = crear({ ...FILA, modalidad: 'retiro' }, true, [luis]);
    b.servicio.asignarSiHayUno('p-1');
    await esperar();
    expect(a.consulta.update).not.toHaveBeenCalled();
    expect(b.consulta.update).not.toHaveBeenCalled();
  });
});

describe('ESQUEMA_ASIGNAR_DOMICILIARIO', () => {
  it('acepta un uuid o null y rechaza lo demás', () => {
    const uuid = '123e4567-e89b-42d3-a456-426614174000';
    expect(
      validarObjeto(ESQUEMA_ASIGNAR_DOMICILIARIO, { domiciliario_id: uuid }),
    ).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_ASIGNAR_DOMICILIARIO, { domiciliario_id: null }),
    ).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_ASIGNAR_DOMICILIARIO, { domiciliario_id: 'x' }),
    ).not.toEqual([]);
    expect(validarObjeto(ESQUEMA_ASIGNAR_DOMICILIARIO, {})).not.toEqual([]);
  });
});
