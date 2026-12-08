import {
  cantidadDe,
  esDireccionReal,
  esNombreReal,
  itemsEscritosDe,
  textoDe,
  validarDatosCliente,
} from './datos-pedido-bot';

const COMPLETOS = {
  nombre: 'Ana',
  apellido: 'Pérez',
  modalidad: 'domicilio',
  direccion: ' Carrera 7 # 17B - 66 ',
};

describe('textoDe', () => {
  it('deja pasar texto y números; lo demás cuenta como vacío', () => {
    expect(textoDe('hola')).toBe('hola');
    expect(textoDe(3)).toBe('3');
    expect(textoDe(undefined)).toBe('');
    expect(textoDe(null)).toBe('');
    expect(textoDe({ a: 1 })).toBe('');
  });
});

describe('itemsEscritosDe', () => {
  it('lee la lista o devuelve vacío si no es una lista', () => {
    expect(itemsEscritosDe({ items: [{ producto: 'x' }] })).toEqual([
      { producto: 'x' },
    ]);
    expect(itemsEscritosDe({ items: 'x' })).toEqual([]);
    expect(itemsEscritosDe({})).toEqual([]);
  });
});

describe('cantidadDe', () => {
  it.each([
    [undefined, 1],
    [0, 1],
    ['abc', 1],
    [-4, 1],
    [3, 3],
    [2.6, 3],
    [500, 20],
  ])('cantidad %j → %i', (cantidad, esperada) => {
    expect(cantidadDe({ cantidad })).toBe(esperada);
  });
});

describe('validarDatosCliente', () => {
  it('acepta un pedido a domicilio completo y recorta la dirección', () => {
    expect(validarDatosCliente(COMPLETOS)).toEqual({
      ok: true,
      datos: {
        modalidad: 'domicilio',
        direccion: 'Carrera 7 # 17B - 66',
        nombre: 'Ana',
        apellido: 'Pérez',
      },
    });
  });

  it('retirar no pide dirección y la modalidad no distingue mayúsculas', () => {
    const resultado = validarDatosCliente({
      ...COMPLETOS,
      modalidad: 'Retiro',
      direccion: undefined,
    });
    expect(resultado).toMatchObject({
      ok: true,
      datos: { modalidad: 'retiro', direccion: undefined },
    });
  });

  it.each([{ nombre: ' ' }, { apellido: '' }])(
    'sin nombre completo (%j) no calcula',
    (cambio) => {
      const resultado = validarDatosCliente({ ...COMPLETOS, ...cambio });
      expect(resultado).toMatchObject({ ok: false });
      expect(!resultado.ok && resultado.texto).toContain('nombre completo');
    },
  );

  it.each([
    { nombre: '[No proporcionado]' },
    { apellido: '[No proporcionado - pendiente de solicitar]' },
    { nombre: '[Cliente no dio apellido]' },
    { apellido: 'Cliente no dio apellido, pendiente de solicitar' },
    { nombre: 'Desconocido' },
    { apellido: 'N/A' },
  ])('un relleno del modelo como nombre (%j) no calcula', (cambio) => {
    const resultado = validarDatosCliente({ ...COMPLETOS, ...cambio });
    expect(!resultado.ok && resultado.texto).toContain('nombre completo');
  });

  it('una modalidad que no existe no calcula', () => {
    const resultado = validarDatosCliente({ ...COMPLETOS, modalidad: 'dron' });
    expect(!resultado.ok && resultado.texto).toContain('Falta la modalidad');
  });

  it('el 27 nov 2026: nombre y dirección "No especificado" no calculan', () => {
    const resultado = validarDatosCliente({
      ...COMPLETOS,
      nombre: 'No especificado',
      apellido: 'No especificado',
      direccion: 'No especificado',
    });
    expect(!resultado.ok && resultado.texto).toContain('nombre completo');
    const sinDireccion = validarDatosCliente({
      ...COMPLETOS,
      direccion: 'No especificado',
    });
    expect(!sinDireccion.ok && sinDireccion.texto).toContain(
      'dirección de entrega',
    );
  });

  it('un domicilio sin dirección no calcula', () => {
    const resultado = validarDatosCliente({ ...COMPLETOS, direccion: '  ' });
    expect(!resultado.ok && resultado.texto).toContain('dirección de entrega');
  });
});

describe('esNombreReal', () => {
  it.each(['Maria', 'Reverol', 'Chalarca Gonzalez', "D'Luyz", 'Núñez'])(
    '"%s" es un nombre',
    (texto) => expect(esNombreReal(texto)).toBe(true),
  );

  it.each([
    '',
    'J',
    '[Ana]',
    'No proporcionado',
    'sin nombre',
    'null',
    'No especificado',
    'Sin especificar',
    'Ninguno',
    'el nombre',
    'el apellido',
    'Nombres',
  ])('"%s" no es un nombre', (texto) =>
    expect(esNombreReal(texto)).toBe(false),
  );
});

describe('esDireccionReal', () => {
  it.each([
    'Calle 44 bis 7-72 barrio la floresta por el letrero de RIOHACHA',
    'kra 6 Nro 26-34 casa 27 conjunto cerrado buenos aires',
    'Carrera 20 14D 18 (frente a la tienda) Coquivacoa',
    'Cl 4 9 99',
    'Kr 7 17 66',
  ])('"%s" es una dirección', (texto) =>
    expect(esDireccionReal(texto)).toBe(true),
  );

  it.each([
    undefined,
    '',
    '12',
    'No especificado',
    'No proporcionada',
    '[Dirección del cliente]',
    'Sin dirección',
    'Por confirmar',
    'N/A',
  ])('"%s" no es una dirección', (texto) =>
    expect(esDireccionReal(texto)).toBe(false),
  );
});
