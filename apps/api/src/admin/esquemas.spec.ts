import { validarObjeto } from '../common/validacion';
import {
  ESQUEMA_ACTIVO_COMBO,
  ESQUEMA_ACTIVO_USUARIO,
  ESQUEMA_ASIGNAR_ROL,
  ESQUEMA_ESTADO_COCINA,
  ESQUEMA_PERMISO_USUARIO,
  ESQUEMA_ACTIVO_CORREO_DOMICILIARIO,
  ESQUEMA_ARCHIVO_CONVERSACION,
  ESQUEMA_CONFIGURACION_CORREOS,
  ESQUEMA_CORREO_DOMICILIARIO,
  ESQUEMA_PERFIL_MENSAJERIA,
  ESQUEMA_VENTA,
} from './esquemas';

describe('ESQUEMA_CONFIGURACION_CORREOS', () => {
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_CONFIGURACION_CORREOS, cuerpo).map((e) => e.campo);

  it('acepta un correo, los dos o ninguno (el panel manda uno por vez)', () => {
    expect(campos({ correo_domiciliario: 'moto@correo.co' })).toEqual([]);
    expect(
      campos({
        correo_domiciliario: 'moto@correo.co',
        correo_avisos_bot: 'bot@correo.co',
      }),
    ).toEqual([]);
    expect(campos({})).toEqual([]);
  });

  it('un correo que no es texto o es demasiado largo es error', () => {
    expect(campos({ correo_domiciliario: 42 })).toEqual([
      'correo_domiciliario',
    ]);
    expect(campos({ correo_avisos_bot: 'a'.repeat(255) })).toEqual([
      'correo_avisos_bot',
    ]);
  });

  it('un campo desconocido es error', () => {
    expect(campos({ correo_cliente: 'x@correo.co' })).toEqual([
      'correo_cliente',
    ]);
  });
});

describe('ESQUEMA_CORREO_DOMICILIARIO', () => {
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_CORREO_DOMICILIARIO, cuerpo).map((e) => e.campo);

  it('acepta el correo con o sin nombre', () => {
    expect(campos({ correo: 'moto@correo.co' })).toEqual([]);
    expect(campos({ correo: 'moto@correo.co', nombre: 'Luis' })).toEqual([]);
  });

  it('sin correo o con un nombre larguísimo es error', () => {
    expect(campos({})).toEqual(['correo']);
    expect(campos({ correo: 'm@c.co', nombre: 'a'.repeat(81) })).toEqual([
      'nombre',
    ]);
  });

  it('un campo desconocido es error', () => {
    expect(campos({ correo: 'm@c.co', activo: true })).toEqual(['activo']);
  });
});

describe('ESQUEMA_ACTIVO_CORREO_DOMICILIARIO', () => {
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_ACTIVO_CORREO_DOMICILIARIO, cuerpo).map(
      (e) => e.campo,
    );

  it('acepta encendido o apagado', () => {
    expect(campos({ activo: true })).toEqual([]);
    expect(campos({ activo: false })).toEqual([]);
  });

  it('un valor que no es booleano es error', () => {
    expect(campos({ activo: 'si' })).toEqual(['activo']);
  });

  it('un campo desconocido es error', () => {
    expect(campos({ activo: true, correo: 'm@c.co' })).toEqual(['correo']);
  });
});

describe('ESQUEMA_ACTIVO_COMBO', () => {
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_ACTIVO_COMBO, cuerpo).map((e) => e.campo);

  it('acepta pausar o reanudar', () => {
    expect(campos({ activo: false })).toEqual([]);
    expect(campos({ activo: true })).toEqual([]);
  });

  it('un valor que no es booleano es error', () => {
    expect(campos({ activo: 'no' })).toEqual(['activo']);
  });

  it('un campo desconocido es error', () => {
    expect(campos({ activo: true, precio: 1 })).toEqual(['precio']);
  });
});

describe('ESQUEMA_VENTA', () => {
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_VENTA, cuerpo).map((e) => e.campo);
  const VENTA = {
    cliente: { nombre: 'Ana' },
    modalidad: 'domicilio',
    metodo_pago: 'efectivo',
    items: [],
  };

  it('acepta pago mixto con el efectivo, y rechaza el efectivo en 0', () => {
    const mixto = { ...VENTA, metodo_pago: 'mixto' };
    expect(campos({ ...mixto, pago_efectivo: 15000 })).toEqual([]);
    expect(campos({ ...mixto, pago_efectivo: 0 })).toContain('pago_efectivo');
  });

  it('acepta el body del punto de venta, con opcionales', () => {
    expect(campos(VENTA)).toEqual([]);
    expect(
      campos({
        ...VENTA,
        direccion_entrega: 'Carrera 7',
        costo_domicilio: 5000,
        notas: 'sin cebolla',
        usar_puntos: true,
      }),
    ).toEqual([]);
  });

  it('el origen de la venta es opcional, pero si viene tiene que ser uno de los conocidos', () => {
    expect(campos({ ...VENTA, origen: 'llamada' })).toEqual([]);
    expect(campos({ ...VENTA, origen: 'paloma' })).toEqual(['origen']);
  });

  it('el estado inicial es opcional: entregado o confirmado (va a cocina), nada más', () => {
    expect(campos({ ...VENTA, estado: 'confirmado' })).toEqual([]);
    expect(campos({ ...VENTA, estado: 'entregado' })).toEqual([]);
    expect(campos({ ...VENTA, estado: 'cancelado' })).toEqual(['estado']);
  });

  it('el descuento y por_cobrar son opcionales; el descuento no puede ser negativo', () => {
    expect(campos({ ...VENTA, descuento: 5000, por_cobrar: true })).toEqual([]);
    expect(campos({ ...VENTA, descuento: -1 })).toEqual(['descuento']);
    expect(campos({ ...VENTA, por_cobrar: 'si' })).toEqual(['por_cobrar']);
  });

  it('el bot de WhatsApp es un origen aparte de WhatsApp Business', () => {
    expect(campos({ ...VENTA, origen: 'whatsapp_bot' })).toEqual([]);
  });

  it('la campaña propia es opcional y es un uuid', () => {
    expect(
      campos({
        ...VENTA,
        campana_mensajeria_id: '7a1c9a52-3c1e-4c55-9b56-2f1f0a9e8d11',
      }),
    ).toEqual([]);
    expect(campos({ ...VENTA, campana_mensajeria_id: 'sabado' })).toEqual([
      'campana_mensajeria_id',
    ]);
  });

  it('la campaña de origen es opcional y es un texto corto', () => {
    expect(campos({ ...VENTA, origen_campana_id: '120210' })).toEqual([]);
    expect(campos({ ...VENTA, origen_campana_id: 5 })).toEqual([
      'origen_campana_id',
    ]);
    expect(campos({ ...VENTA, campana: 'x' })).toEqual(['campana']);
  });

  it('exige cliente, modalidad, método de pago e items', () => {
    expect(campos({})).toEqual([
      'cliente',
      'modalidad',
      'metodo_pago',
      'items',
    ]);
  });

  it('una modalidad inventada, un costo negativo o items que no son lista es error', () => {
    expect(
      campos({
        ...VENTA,
        modalidad: 'volando',
        costo_domicilio: -1,
        items: 'x',
      }),
    ).toEqual(['modalidad', 'costo_domicilio', 'items']);
  });

  it('un campo desconocido es error', () => {
    expect(campos({ ...VENTA, descuento_porcentaje: 50 })).toEqual([
      'descuento_porcentaje',
    ]);
  });
});

describe('ESQUEMA_PERFIL_MENSAJERIA', () => {
  it('acepta un objeto vacío', () => {
    expect(validarObjeto(ESQUEMA_PERFIL_MENSAJERIA, {})).toEqual([]);
  });

  it('rechaza propiedades inesperadas', () => {
    expect(
      validarObjeto(ESQUEMA_PERFIL_MENSAJERIA, { extra: true }).map(
        (e) => e.campo,
      ),
    ).toEqual(['extra']);
  });
});

describe('ESQUEMA_ARCHIVO_CONVERSACION', () => {
  const base = {
    nombre: 'menu.pdf',
    mime: 'application/pdf',
    datos_base64: 'JVBERi0=',
  };
  const campos = (cuerpo: object) =>
    validarObjeto(ESQUEMA_ARCHIVO_CONVERSACION, cuerpo).map((e) => e.campo);

  it('acepta un archivo con o sin pie', () => {
    expect(campos(base)).toEqual([]);
    expect(campos({ ...base, leyenda: 'Aquí el menú' })).toEqual([]);
  });

  it('rechaza un tipo que no es JPG, PNG ni PDF', () => {
    expect(campos({ ...base, mime: 'text/html' })).toEqual(['mime']);
  });

  it('rechaza un archivo sin contenido', () => {
    expect(campos({ ...base, datos_base64: '' })).toEqual(['datos_base64']);
  });

  it('rechaza un campo desconocido', () => {
    expect(campos({ ...base, extra: 1 })).toEqual(['extra']);
  });
});

describe('permisos de usuarios', () => {
  const campos = (
    esquema: Parameters<typeof validarObjeto>[0],
    cuerpo: object,
  ) => validarObjeto(esquema, cuerpo).map((e) => e.campo);

  it('ESQUEMA_PERMISO_USUARIO acepta dar, quitar y borrar el ajuste', () => {
    expect(campos(ESQUEMA_PERMISO_USUARIO, { acceso: true })).toEqual([]);
    expect(campos(ESQUEMA_PERMISO_USUARIO, { acceso: false })).toEqual([]);
    expect(campos(ESQUEMA_PERMISO_USUARIO, { acceso: null })).toEqual([]);
  });
  it('ESQUEMA_PERMISO_USUARIO rechaza un valor que no es booleano y campos extra', () => {
    expect(campos(ESQUEMA_PERMISO_USUARIO, { acceso: 'si' })).toEqual([
      'acceso',
    ]);
    expect(campos(ESQUEMA_PERMISO_USUARIO, {})).toEqual(['acceso']);
    expect(campos(ESQUEMA_PERMISO_USUARIO, { acceso: true, x: 1 })).toEqual([
      'x',
    ]);
  });
  it('ESQUEMA_ACTIVO_USUARIO exige un booleano', () => {
    expect(campos(ESQUEMA_ACTIVO_USUARIO, { activo: false })).toEqual([]);
    expect(campos(ESQUEMA_ACTIVO_USUARIO, { activo: 'no' })).toEqual([
      'activo',
    ]);
    expect(campos(ESQUEMA_ACTIVO_USUARIO, { activo: true, x: 1 })).toEqual([
      'x',
    ]);
  });
  it('ESQUEMA_ESTADO_COCINA solo deja el tramo de la cocina', () => {
    expect(campos(ESQUEMA_ESTADO_COCINA, { estado: 'en_preparacion' })).toEqual(
      [],
    );
    expect(campos(ESQUEMA_ESTADO_COCINA, { estado: 'cancelado' })).toEqual([
      'estado',
    ]);
    expect(
      campos(ESQUEMA_ESTADO_COCINA, { estado: 'entregado', total: 0 }),
    ).toEqual(['total']);
  });
  it('ESQUEMA_ASIGNAR_ROL acepta el rol cocina', () => {
    expect(
      campos(ESQUEMA_ASIGNAR_ROL, { email: 'a@b.co', rol: 'cocina' }),
    ).toEqual([]);
  });
});
