import {
  esReferenciaAlTelefono,
  telefonoEnMensajes,
  textoTelefonoTomado,
} from './telefono-escrito';

describe('telefonoEnMensajes', () => {
  it('encuentra el celular escrito con espacios, guiones o +57', () => {
    expect(telefonoEnMensajes(['mi cel 315 786 1208'])).toBe('3157861208');
    expect(telefonoEnMensajes(['315-786-1208'])).toBe('3157861208');
    expect(telefonoEnMensajes(['+57 315 786 1208'])).toBe('3157861208');
  });

  it('se queda con el último número que escribió el cliente', () => {
    expect(
      telefonoEnMensajes([
        'Ana Pérez 3001112233',
        'Calle 44 bis 7-72',
        'mejor al 3209998877',
      ]),
    ).toBe('3209998877');
  });

  it('no toma direcciones, montos ni números que no son celulares', () => {
    expect(
      telefonoEnMensajes([
        'calle 44 bis 7-72',
        'son 45000?',
        'fijo 6057281234',
        'pedido 12345',
      ]),
    ).toBeNull();
  });
});

describe('esReferenciaAlTelefono', () => {
  it.each(['A ese el q t di', 'el mismo', 'ya te lo di', 'ese'])(
    '"%s" apunta al número que ya dio',
    (texto) => {
      expect(esReferenciaAlTelefono(texto)).toBe(true);
    },
  );

  it.each(['3157861208', 'no tengo', 'Ana Pérez'])('"%s" no', (texto) => {
    expect(esReferenciaAlTelefono(texto)).toBe(false);
  });
});

it('el aviso le dice al cliente a qué número lo contactan', () => {
  expect(textoTelefonoTomado('3157861208')).toContain('3157861208');
});
