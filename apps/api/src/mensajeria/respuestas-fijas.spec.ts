import { diaSemanaBogota } from '../common/promocion';
import {
  detectarIntencion,
  textoDeIntencion,
  detectarIntenciones,
  textoGracias,
  textoLinkPago,
  textoWhatsapp,
  textoDescuento,
  textoDomicilio,
  textoEnvioGratis,
  textoPagos,
  textoTelefono,
  textoHorarioFijo,
  textoMitadYMitad,
  textoTamanos,
  textoUbicacion,
  type IntencionFija,
} from './respuestas-fijas';

// Noviembre de 2026: martes 3, miércoles 4, jueves 5, viernes 6, sábado 7,
// domingo 8, lunes 9. Bogotá es UTC-5, sin horario de verano.
const bogota = (dia: number, hora: string): Date =>
  new Date(`2026-11-${String(dia).padStart(2, '0')}T${hora}:00-05:00`);

describe('textoDescuento (20% solo miércoles y jueves hasta las 8:00 p.m.)', () => {
  it('el miércoles antes de las 8:00 p.m. está activo', () => {
    const texto = textoDescuento(bogota(4, '15:00'));
    expect(texto).toContain('Hoy miércoles tienes 20% de descuento');
    expect(texto).toContain('hasta las 8:00 p.m.');
    expect(texto).toContain('sobre el valor de tus pizzas');
    expect(texto).toContain('el domicilio no tiene descuento');
  });

  it('a las 7:59 p.m. todavía está activo y a las 8:00 p.m. ya no', () => {
    expect(textoDescuento(bogota(4, '19:59'))).toContain(
      'tienes 20% de descuento',
    );
    const cerrado = textoDescuento(bogota(4, '20:00'));
    expect(cerrado).toContain('Hoy ya terminó');
    expect(cerrado).toContain('mañana jueves');
  });

  it('el jueves antes de las 8:00 p.m. está activo; después, el próximo es el miércoles', () => {
    expect(textoDescuento(bogota(5, '10:00'))).toContain(
      'Hoy jueves tienes 20% de descuento',
    );
    const tarde = textoDescuento(bogota(5, '20:30'));
    expect(tarde).toContain('Hoy ya terminó');
    expect(tarde).toContain('el próximo miércoles');
  });

  it('los demás días explica la regla y cuándo vuelve', () => {
    const regla = 'aplica solo los miércoles y jueves, hasta las 8:00 p.m.';
    expect(textoDescuento(bogota(3, '12:00'))).toContain('mañana miércoles');
    expect(textoDescuento(bogota(6, '12:00'))).toContain(
      'el próximo miércoles',
    );
    expect(textoDescuento(bogota(7, '12:00'))).toContain(regla);
    expect(textoDescuento(bogota(8, '12:00'))).toContain(
      'Hoy domingo no está activo',
    );
    expect(textoDescuento(bogota(9, '12:00'))).toContain('este miércoles');
  });

  it('usa el día de Bogotá y no el de UTC', () => {
    // Miércoles 8:30 p.m. en Bogotá = jueves 1:30 a.m. UTC.
    const instante = new Date('2026-11-05T01:30:00Z');
    expect(diaSemanaBogota(instante)).toBe(3);
    expect(textoDescuento(instante)).toContain('mañana jueves');
  });
});

describe('textos fijos del negocio', () => {
  it('el horario y el estado salen del código, sin repetir "ahora mismo"', () => {
    const cerrado = textoHorarioFijo(bogota(4, '08:00'));
    expect(cerrado).toContain('4:00pm – 11:00pm');
    expect(cerrado.match(/[Aa]hora mismo/g)).toHaveLength(1);
    expect(textoHorarioFijo(bogota(4, '18:00'))).toContain('abierto');
  });

  it('domicilio, tamaños y mitad y mitad usan los datos confirmados', () => {
    expect(textoDomicilio()).toContain('$5.000');
    expect(textoDomicilio()).toContain('toda la zona urbana de Riohacha');
    expect(textoTamanos()).toContain('Mediana: 8 porciones, 30 centímetros');
    expect(textoMitadYMitad()).toContain('sabor de mayor valor');
    expect(textoMitadYMitad()).not.toMatch(/\$\d/);
  });

  it('la dirección dice que estamos al sur de Riohacha', () => {
    expect(textoUbicacion()).toBe(
      'Estamos en la Carrera 7 # 17B - 66, al sur de Riohacha, La Guajira 📍',
    );
  });
});

describe('detectarIntencion con mensajes reales de clientes', () => {
  const casos: [string, IntencionFija | null][] = [
    ['¿Cómo aplico el 20% de descuento?', 'descuento'],
    ['hay alguna promo?', 'descuento'],
    ['Me regalas el menú', 'menu'],
    ['regálame la carta', 'menu'],
    ['Tienen carta,?', 'menu'],
    ['Enviame el menú por fa', 'menu'],
    ['Ver menú 🍕', 'menu'],
    ['Hacer un pedido 🛵', 'pedir'],
    ['Horario y ubicación 📍', 'horarioUbicacion'],
    ['¿Qué horario tienen?', 'horario'],
    ['dónde están hubicad', 'ubicacion'],
    ['direcion', 'ubicacion'],
    ['En que parte de Riohacha están ubicados', 'ubicacion'],
    ['Y el envío sale por cuanto', 'domicilio'],
    ['¿Llegan a domicilio a mi barrio?', 'domicilio'],
    // 4 y 5 dic 2026 (Messenger: la contestaba el modelo, sin zonas lejanas).
    ['¿Cuál es el área de entrega habitual?', 'domicilio'],
    ['Hola ,buenas .\nMe regala más información por favor', 'saludo'],
    ['Que es lo que ofrece', 'menu'],
    ['Que precio tiene las pizzas', 'precios'],
    ['Cuanto cuesta la pizza', 'precios'],
    ['Precio de la hawaiana porción personal', 'precios'],
    ['Valor tamaño normal', 'precios'],
    ['Cuál es el valor del domicilio', 'domicilio'],
    ['cuántas porciones trae la mediana', 'tamanos'],
    ['Como trasfiero?', null],
    ['Como transfiero?', 'pagos'],
    ['Tengo nequi', 'pagos'],
    ['Mi vida necesito hablar con una persona', 'humano'],
    ['Hablar con una persona 👤', 'humano'],
    ['humano', 'humano'],
    // Botón del anuncio: el bot saluda y ayuda, no deriva (19 dic 2026).
    ['¿Hay alguien con quien pueda chatear?', 'saludo'],
    ['buenas', 'saludo'],
    ['Hola', 'saludo'],
    ['Hola quiero información', 'saludo'],
    ['¡Hola! Quiero más información', 'saludo'],
    ['info por favor', 'saludo'],
    ['iniciar', 'saludo'],
    [
      'Una pregunta al encargar la media solo us de un menú o uno puede pedir mural una y mitad otra',
      'mitad',
    ],
    ['¿Se puede mitad y mitad?', 'mitad'],
    ['Cuál es el número de WhatsApp', 'whatsapp'],
    [
      'Hola buenas noches deseo su número de contacto para hacer pedido',
      'whatsapp',
    ],
    ['tienen whatsapp?', 'whatsapp'],
    ['Me regalas el número?', 'whatsapp'],
    ['mi número es 3008392278', null],
    ['3008392278', null],
    ['cuál es el número de mi pedido', null],
    ['¿Qué zonas cubren para entrega a domicilio?', 'domicilio'],
    ['Teléfono', 'whatsapp'],
    ['Regáleme el wp', 'whatsapp'],
    ['Regáleme el what sap', 'whatsapp'],
    ['me da el whats app', 'whatsapp'],
    ['Buenas cual es el número de domicilio', 'whatsapp'],
    ['Ok gracias', 'gracias'],
    ['Grasia', 'gracias'],
    ['listo', 'gracias'],
    ['Frente al palacio de justicia?', 'ubicacion'],
    ['https://checkout.bold.co/payment/LNK_NLBBVR9PQ9', 'linkPago'],
  ];

  it.each(casos)('"%s" → %s', (texto, esperado) => {
    expect(detectarIntencion(texto)).toBe(esperado);
  });

  it('lo que no es de texto fijo sigue su camino (Gemini o el pedido)', () => {
    expect(detectarIntencion('¿Qué trae la Horebs Especial?')).toBeNull();
    expect(detectarIntencion('Una mediana')).toBeNull();
    expect(
      detectarIntencion('Hola quiero una hawaiana mediana para dos personas'),
    ).toBeNull();
  });

  it('un mensaje largo con los datos de un pedido no lo agarra una respuesta fija', () => {
    const pedido =
      'Liseth Amaya Medina \nCarrera 12A #38-14 Barrio Comunitario \n3015643983\nPago por Nequi o Brebe';
    expect(detectarIntencion(pedido)).toBeNull();
    const mitad =
      'Yessedy Cotes \n3188043918\nCalle 14 a #22-14 cooperativo\nPizza media \nMitad jamón con queso y la otra pizza ranchera';
    expect(detectarIntencion(mitad)).toBeNull();
  });

  it('"humano" y el descuento se contestan aunque el mensaje sea largo', () => {
    expect(
      detectarIntencion(
        'Hola buenas tardes mi nombre es Carlos y vi la publicidad del 20% de descuento en Facebook, ¿cómo lo aplico?',
      ),
    ).toBe('descuento');
  });
});

describe('detectarIntenciones: dos preguntas en un mensaje', () => {
  it('contesta el WhatsApp y también los precios', () => {
    expect(
      detectarIntenciones(
        'buenas tardes me puede decir el precio los precios de las pizzas grande y pequeña por favor muchas gracias o tienen WhatsApp',
      ),
    ).toEqual(['whatsapp', 'precios']);
  });

  it('un mensaje corto con una sola pregunta da una sola intención', () => {
    expect(detectarIntenciones('¿Qué horario tienen?')).toEqual(['horario']);
  });

  it('nunca más de dos ni repetidas', () => {
    const r = detectarIntenciones(
      'hola quiero hablar con una persona, cuál es el whatsapp, hay descuento y cuánto cuesta el domicilio?',
    );
    expect(r).toHaveLength(2);
    expect(new Set(r).size).toBe(2);
  });

  it('una dirección suelta sin pregunta no es ubicación', () => {
    expect(detectarIntenciones('Calle 10 frente al parque')).toEqual([]);
  });

  it('la dirección del cliente no se contesta con la del local (26 y 27 nov 2026)', () => {
    expect(
      detectarIntenciones('Dirección | Carrera 20 14D 18 | Coquivacoa'),
    ).toEqual([]);
    expect(
      detectarIntenciones(
        'calle 44 bis 7-72 por el callejón donde está la palabra Riohacha',
      ),
    ).toEqual([]);
    expect(detectarIntenciones('mi dirección es barrio 15 de mayo')).toEqual(
      [],
    );
  });

  it('"donde está…" ya no coincide con "donde es"', () => {
    expect(detectarIntencion('la casa donde está el árbol')).toBeNull();
    expect(detectarIntencion('¿dónde es?')).toBe('ubicacion');
    expect(detectarIntencion('¿en qué barrio están ubicados?')).toBe(
      'ubicacion',
    );
  });
});

describe('textos de link de pago y gracias', () => {
  it('el link de Bold se reconoce como el pago oficial', () => {
    expect(textoLinkPago()).toContain('Bold');
    expect(textoGracias()).toContain('Con gusto');
  });
});

describe('textoWhatsapp', () => {
  it('manda el enlace que abre el chat de WhatsApp del negocio (315 786 1208)', () => {
    expect(textoWhatsapp()).toContain('https://wa.me/573157861208');
  });
});

describe('textoTamanos: solo el tamaño preguntado', () => {
  it('la personal no trae la mediana ni la grande', () => {
    const texto = textoTamanos('La personal cuántas porciones trae cada una');
    expect(texto).toContain('Personal: 6 porciones, 24 centímetros');
    expect(texto).not.toMatch(/Mediana|Grande/);
  });

  it('dos tamaños nombrados trae esos dos; ninguno, los tres', () => {
    expect(textoTamanos('la mediana y la grande')).not.toContain('Personal');
    expect(textoTamanos('cuántas porciones traen')).toMatch(
      /Personal[\s\S]*Mediana[\s\S]*Grande/,
    );
  });
});

describe('textos fijos del 6 dic 2026', () => {
  it('envío gratis: no hay, cuesta $5.000 y solo el combo lo incluye', () => {
    expect(textoEnvioGratis()).toContain('No tenemos envío gratis');
    expect(textoEnvioGratis()).toContain('$5.000');
    expect(textoEnvioGratis()).toContain('Combo Personal');
  });

  it('pagos: la llave Bre-B sirve desde Nequi', () => {
    expect(textoPagos()).toContain('Nequi');
    expect(textoPagos()).toContain('1118843420');
    expect(textoPagos()).toContain('Pizzería Horebs');
  });

  it('teléfono: el del negocio', () => {
    expect(textoTelefono()).toContain('+57 315 786 1208');
  });

  it('"domi gratis" contesta solo lo del envío gratis', () => {
    expect(detectarIntenciones('el domi gratis?')).toEqual(['envioGratis']);
  });
});

describe('respuestas fijas de dic 2026', () => {
  it('"¿qué barrio?" da la dirección sin inventar un barrio', () => {
    expect(detectarIntencion('Que barrio manito')).toBe('barrio');
    expect(textoDeIntencion('barrio', new Date())).toContain('Carrera 7');
    expect(textoDeIntencion('barrio', new Date())).not.toContain('Olivos');
  });

  it('"¿a nombre de quién está la llave?" dice el titular', () => {
    expect(detectarIntencion('A nombre de quién está la llave')).toBe(
      'titularLlave',
    );
    expect(textoDeIntencion('titularLlave', new Date())).toContain(
      'Jorge Maikel Sierra Amaya',
    );
  });

  it('una pregunta por trabajo se contesta con el teléfono del negocio', () => {
    expect(
      detectarIntencion(
        'Era para preguntar si no entran necesitando trabajadores',
      ),
    ).toBe('empleo');
    expect(detectarIntencion('¿ustedes trabajan el 24?')).not.toBe('empleo');
  });

  it('"¿hay alguien con quien pueda chatear?" es el botón del anuncio: saluda', () => {
    expect(detectarIntencion('¿Hay alguien con quien pueda chatear?')).toBe(
      'saludo',
    );
  });

  it('pedir hablar con alguien de verdad sí pasa al equipo', () => {
    expect(detectarIntencion('Quiero hablar con alguien del equipo')).toBe(
      'humano',
    );
  });
});

describe('retiro en el local', () => {
  it('"Retirarla manito" confirma el retiro con la dirección', () => {
    expect(detectarIntencion('Retirarla manito')).toBe('retiro');
    expect(textoDeIntencion('retiro', new Date())).toContain('Carrera 7');
  });
  it('una dirección de entrega no es un retiro', () => {
    expect(detectarIntencion('Calle 4 # 5-53 voy a recoger')).not.toBe(
      'retiro',
    );
  });
});

describe('pedidos grandes y cotizaciones', () => {
  it.each([
    'estoy cotizando para ver como me salen 60 porciones para el 24',
    'Quiero 8 pizzas para el sábado',
    'una cotización para 40 personas',
  ])('"%s" pasa al equipo', (texto) => {
    expect(detectarIntencion(texto)).toBe('humano');
  });

  it.each(['¿cuántas porciones trae la grande?', 'quiero 2 pizzas'])(
    '"%s" sigue su camino normal',
    (texto) => {
      expect(detectarIntencion(texto)).not.toBe('humano');
    },
  );
});
