import {
  BOTON,
  completarDireccion,
  direccionDeUbicacion,
  direccionEscritaValida,
  esCancelar,
  esNombrePlausible,
  esPregunta,
  esSaludoOIntencionDePedir,
  horaDe,
  horaEscrita,
  metodoPagoDe,
  modalidadDe,
  separarNombre,
  siguientePaso,
  telefonoDelContexto,
  tieneNombreReal,
  validarTelefonoCO,
} from './checkout-whatsapp';

const texto = (t: string) => ({ tipo: 'texto' as const, texto: t });
const pasoConTelefono = (checkout: Parameters<typeof siguientePaso>[0]) =>
  siguientePaso(checkout, '573157861208');

describe('modalidadDe', () => {
  it('toma el botón', () => {
    expect(modalidadDe({ tipo: 'boton', id: BOTON.domicilio })).toBe(
      'domicilio',
    );
    expect(modalidadDe({ tipo: 'boton', id: BOTON.local })).toBe('local');
  });

  it.each([
    ['A domicilio por favor', 'domicilio'],
    ['me la envían', 'domicilio'],
    ['paso a recogerla', 'retiro'],
    ['la retiro yo', 'retiro'],
    ['para comer en el local', 'local'],
  ])('entiende "%s"', (t, esperado) => {
    expect(modalidadDe(texto(t))).toBe(esperado);
  });

  it('una pregunta no es una modalidad', () => {
    expect(modalidadDe(texto('¿cuánto se demora?'))).toBeNull();
  });
});

describe('metodoPagoDe', () => {
  it.each([
    ['efectivo', 'efectivo'],
    ['Transferencia', 'transferencia'],
    ['por Nequi', 'transferencia'],
    ['con tarjeta', 'tarjeta'],
  ])('entiende "%s"', (t, esperado) => {
    expect(metodoPagoDe(texto(t))).toBe(esperado);
  });

  it('toma el botón', () => {
    expect(metodoPagoDe({ tipo: 'boton', id: BOTON.transferencia })).toBe(
      'transferencia',
    );
  });
});

describe('separarNombre', () => {
  it('nombre y apellido, con mayúscula inicial', () => {
    expect(separarNombre('me llamo jorge sierra')).toEqual({
      nombre: 'Jorge',
      apellido: 'Sierra',
    });
  });

  it('apellidos compuestos quedan juntos', () => {
    expect(separarNombre('María José Pérez Gómez').apellido).toBe(
      'José Pérez Gómez',
    );
  });

  it('una sola palabra deja el apellido para preguntarlo', () => {
    expect(separarNombre('Jorge')).toEqual({ nombre: 'Jorge', apellido: null });
  });
});

describe('esNombrePlausible', () => {
  it.each([
    'Ana',
    'Luis eduardo Fernández',
    'María José Pérez Gómez',
    'Juan Carlos de la Hoz',
    'soy Jorge Sierra',
  ])('"%s" es un nombre', (nombre) => {
    expect(esNombrePlausible(nombre)).toBe(true);
  });

  it.each([
    '3043223831 este es el número para que me llame el domicilio nairobis zarraga',
    'quiero una pizza hawaiana',
    'mi celular es 3001234567',
    '3043223831',
    '',
  ])('"%s" no es un nombre', (frase) => {
    expect(esNombrePlausible(frase)).toBe(false);
  });
});

describe('siguientePaso', () => {
  it('pide en orden lo que falta', () => {
    expect(pasoConTelefono({ paso: 'modalidad' })).toBe('modalidad');
    expect(pasoConTelefono({ paso: 'modalidad', modalidad: 'domicilio' })).toBe(
      'direccion',
    );
    expect(pasoConTelefono({ paso: 'modalidad', modalidad: 'retiro' })).toBe(
      'nombre',
    );
    expect(
      pasoConTelefono({
        paso: 'nombre',
        modalidad: 'domicilio',
        direccion: 'Calle 1',
        nombre: 'Jorge',
        apellido: 'Sierra',
      }),
    ).toBe('hora');
    expect(
      pasoConTelefono({
        paso: 'hora',
        modalidad: 'retiro',
        nombre: 'Jorge',
        apellido: 'Sierra',
        entrega: '18:30',
      }),
    ).toBe('pago');
  });

  it('"Sí, ahí" sobre "Cl 4 9 99" avanza al paso siguiente (7 dic 2026)', () => {
    const checkout = {
      paso: 'direccion' as const,
      modalidad: 'domicilio' as const,
      direccionSugerida: 'Cl 4 9 99',
      nombre: 'Alvaro',
      apellido: 'Rodríguez',
    };
    expect(
      completarDireccion(checkout, {
        tipo: 'boton',
        id: BOTON.direccionAnterior,
      }),
    ).toBe(true);
    expect(pasoConTelefono(checkout)).toBe('hora');
  });

  it('un nombre o una dirección de relleno cuentan como faltantes', () => {
    const completo = {
      paso: 'pago' as const,
      modalidad: 'domicilio' as const,
      direccion: 'Calle 44 bis 7-72',
      nombre: 'María Piedad',
      apellido: 'Andrade',
      entrega: 'ya',
    };
    expect(pasoConTelefono(completo)).toBe('pago');
    expect(pasoConTelefono({ ...completo, direccion: 'No especificado' })).toBe(
      'direccion',
    );
    expect(
      pasoConTelefono({
        ...completo,
        nombre: 'No especificado',
        apellido: 'No especificado',
      }),
    ).toBe('nombre');
  });
});

describe('horaEscrita con separadores raros', () => {
  it.each([
    ['Para las 6;30pm', '18:30'],
    ['6,30 pm', '18:30'],
    ['6h30', '18:30'],
    ['7:30 p.m.', '19:30'],
  ])('"%s" → %s', (escrito, hora) => {
    expect(horaEscrita(escrito)).toBe(hora);
  });
});

describe('horaDe', () => {
  it('toma la fila de la lista de franjas', () => {
    expect(horaDe({ tipo: 'boton', id: 'ck:hora:18:30' })).toBe('18:30');
    expect(horaDe({ tipo: 'boton', id: 'ck:hora:ya' })).toBe('ya');
  });

  it('entiende "lo antes posible" escrito', () => {
    expect(horaDe(texto('Lo antes posible porfa'))).toBe('ya');
  });

  it.each([
    'Ya',
    'Para ya',
    'Pa Ya',
    'pal ya',
    'ya!',
    'Ahora mismo',
    'Para ya por favor',
    'Lo más rápido',
    'Enseguida',
    'en seguida por favor',
  ])('entiende "%s" como lo antes posible', (escrito) =>
    expect(horaDe(texto(escrito))).toBe('ya'),
  );

  it.each(['ya te dije la dirección', 'para mañana', 'a las 9'])(
    '"%s" no es una hora de la lista',
    (escrito) => expect(horaDe(texto(escrito))).toBeNull(),
  );

  it('otro botón no es una hora', () => {
    expect(horaDe({ tipo: 'boton', id: BOTON.efectivo })).toBeNull();
  });
});

describe('ubicación y dirección', () => {
  it('arma un link de Google Maps con lo que venga', () => {
    expect(
      direccionDeUbicacion({
        tipo: 'ubicacion',
        latitud: 11.54,
        longitud: -72.9,
        direccion: 'Cra 7 # 33-66',
      }),
    ).toBe('Cra 7 # 33-66 — https://maps.google.com/?q=11.54,-72.9');
    expect(
      direccionDeUbicacion({ tipo: 'ubicacion', latitud: 1, longitud: 2 }),
    ).toBe('📍 https://maps.google.com/?q=1,2');
  });

  it('una dirección escrita necesita al menos 5 caracteres', () => {
    expect(direccionEscritaValida('si')).toBe(false);
    expect(direccionEscritaValida('Carrera 7H1 # 33 - 66')).toBe(true);
  });

  it.each([
    'Por el batallón',
    'Me encuentro en éxito',
    'Viva guajira',
    'Cerca del hospital',
  ])('acepta la referencia conocida "%s" (caso real del 15–17 dic)', (t) =>
    expect(direccionEscritaValida(t)).toBe(true),
  );

  it('sigue rechazando frases sin dirección ni sitio', () => {
    expect(direccionEscritaValida('No sólo quiero una')).toBe(false);
    expect(direccionEscritaValida('por favor')).toBe(false);
  });

  it('acepta hasta 300 caracteres, igual que el checkout web', () => {
    expect(direccionEscritaValida(`Calle 1 ${'a'.repeat(292)}`)).toBe(true);
    expect(direccionEscritaValida(`Calle 1 ${'a'.repeat(293)}`)).toBe(false);
  });

  it('exige un número o una palabra de dirección (caso real del 18 nov)', () => {
    expect(direccionEscritaValida('No sólo quiero una')).toBe(false);
    expect(direccionEscritaValida('Solo quiero una de veinte')).toBe(false);
    expect(direccionEscritaValida('Carrera 12c #27a32')).toBe(true);
    expect(direccionEscritaValida('Jácome x la calle 33')).toBe(true);
    expect(
      direccionEscritaValida('Barrio Comunitario, frente a la tienda'),
    ).toBe(true);
  });
});

describe('cancelar y saludo', () => {
  it('reconoce cancelar', () => {
    expect(esCancelar('Cancelar')).toBe(true);
    expect(esCancelar('no quiero cancelar nada')).toBe(false);
    // 19 dic 2026: quitar un adicional no cancela el pedido.
    expect(esCancelar('Cancelar la adición')).toBe(false);
    expect(esCancelar('cancelar el borde de queso')).toBe(false);
    expect(esCancelar('Cancelar pedido')).toBe(true);
  });

  it('saludo corto sí, pregunta concreta no', () => {
    expect(esSaludoOIntencionDePedir('Hola')).toBe(true);
    expect(esSaludoOIntencionDePedir('Buenas noches')).toBe(true);
    expect(esSaludoOIntencionDePedir('quiero pedir')).toBe(true);
    expect(esSaludoOIntencionDePedir('¿a qué hora abren?')).toBe(false);
  });

  describe('validarTelefonoCO', () => {
    it('valida números colombianos de 10 dígitos o con prefijo 57', () => {
      expect(validarTelefonoCO('3157861208')).toBe('3157861208');
      expect(validarTelefonoCO('+57 315 786 1208')).toBe('3157861208');
      expect(validarTelefonoCO('12345')).toBeNull();
      expect(validarTelefonoCO('abcd')).toBeNull();
    });
  });

  describe('siguientePaso sin el número del cliente', () => {
    it('pide teléfono si no se conoce de antes (Messenger, Instagram o WhatsApp con usuario)', () => {
      const checkout = {
        paso: 'nombre' as const,
        modalidad: 'domicilio' as const,
        direccion: 'Calle 1 # 2-3',
        nombre: 'Carlos',
        apellido: 'Gómez',
      };
      expect(siguientePaso(checkout)).toBe('telefono');
      expect(siguientePaso(checkout, null)).toBe('telefono');
    });

    it('omite teléfono si ya está en el contexto o en el checkout', () => {
      const checkout = {
        paso: 'nombre' as const,
        modalidad: 'domicilio' as const,
        direccion: 'Calle 1 # 2-3',
        nombre: 'Carlos',
        apellido: 'Gómez',
      };
      expect(siguientePaso(checkout, '3157861208')).toBe('hora');
      expect(siguientePaso({ ...checkout, telefono: '3157861208' })).toBe(
        'hora',
      );
    });
  });
});

describe('telefonoDelContexto', () => {
  const base = { conversacionId: 'cv', mensajeId: null };

  it('en WhatsApp el id es el teléfono', () => {
    expect(
      telefonoDelContexto({
        ...base,
        canal: 'whatsapp',
        identificadorExterno: '573157861208',
      }),
    ).toBe('573157861208');
  });

  it('con un BSUID de WhatsApp no hay teléfono hasta que el cliente lo da', () => {
    const ctx = {
      ...base,
      canal: 'whatsapp' as const,
      identificadorExterno: 'CO.13491208655302741918',
    };
    expect(telefonoDelContexto(ctx)).toBeUndefined();
    expect(telefonoDelContexto({ ...ctx, telefono: '3157861208' })).toBe(
      '3157861208',
    );
  });
});

describe('tieneNombreReal', () => {
  it('un cliente con nombre y apellido normales sí', () => {
    expect(tieneNombreReal({ nombre: 'Miguel', apellido: 'Fontalvo' })).toBe(
      true,
    );
  });

  it('un cliente guardado con una frase como apellido no (6 dic 2026)', () => {
    expect(
      tieneNombreReal({
        nombre: 'Nairobis',
        apellido:
          'Este Es El Número Para Que Me Llame El Domicilio Nairobis Zarraga',
      }),
    ).toBe(false);
  });

  it('la etiqueta en vez del dato no', () => {
    expect(
      tieneNombreReal({ nombre: 'el nombre', apellido: 'el apellido' }),
    ).toBe(false);
  });
});

describe('completarDireccion', () => {
  it.each(['Si', 'sí, ahí', 'Esa'])(
    '"%s" escrito acepta la dirección ofrecida (6 dic 2026)',
    (escrito) => {
      const checkout = {
        paso: 'direccion' as const,
        direccionSugerida: 'Carrera 24 calle 14i/05',
      };
      expect(
        completarDireccion(checkout, { tipo: 'texto', texto: escrito }),
      ).toBe(true);
      expect(checkout).toMatchObject({ direccion: 'Carrera 24 calle 14i/05' });
    },
  );

  it('"Si" sin dirección ofrecida no inventa una', () => {
    const checkout: { paso: 'direccion'; direccion?: string } = {
      paso: 'direccion',
    };
    expect(completarDireccion(checkout, { tipo: 'texto', texto: 'Si' })).toBe(
      false,
    );
    expect(checkout.direccion).toBeUndefined();
  });
});

describe('esPregunta sin signo de pregunta (8 dic 2026)', () => {
  it.each(['Puedes enviar foto', 'Q trae la pizza ingredientes', 'Y que trae'])(
    '"%s" es una pregunta: no la contesta el paso de la dirección',
    (texto) => expect(esPregunta(texto)).toBe(true),
  );

  it.each(['Calle 38#11A-31 barrio comunitario', 'Cr3 con 28a #47'])(
    '"%s" no es una pregunta',
    (texto) => expect(esPregunta(texto)).toBe(false),
  );
});
