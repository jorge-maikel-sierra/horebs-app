import { leerDatosJuntos, telefonoEnTexto } from './datos-juntos';

describe('datos juntos en un mensaje', () => {
  it('separa nombre, teléfono y referencia', () => {
    const datos = leerDatosJuntos(
      'MAYELIS PACHECO\n3158348444\nSoy la guarda de Seguridad, yo mismo la recibo',
    );
    expect(datos.nombre).toBe('MAYELIS PACHECO');
    expect(datos.telefono).toBe('3158348444');
    expect(datos.extra).toBe('Soy la guarda de Seguridad, yo mismo la recibo');
  });

  it('el método de pago no es parte del nombre ni de la nota', () => {
    const datos = leerDatosJuntos(
      'Yoandry Rodriguez\n3043307672\nPago en efectivo',
    );
    expect(datos.nombre).toBe('Yoandry Rodriguez');
    expect(datos.telefono).toBe('3043307672');
    expect(datos.extra).toBeNull();
  });

  it('encuentra el celular dentro de un mensaje largo', () => {
    expect(
      telefonoEnTexto('Mayra / Carrera 26 # 33 a 29 / 321 391 3722 / Efectivo'),
    ).toBe('3213913722');
    expect(telefonoEnTexto('Carrera 26 # 33 a 29')).toBeNull();
  });
});
