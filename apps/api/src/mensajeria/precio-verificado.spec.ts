import { precioNoVerificado, preciosEscritos } from './precio-verificado';

describe('preciosEscritos', () => {
  it('lee los formatos que usa el modelo', () => {
    expect(
      preciosEscritos(
        'Sale en *$30.000*, el adicional $ 9,000, o $200; 48.000 pesos o 21 mil',
      ),
    ).toEqual([30000, 9000, 200, 48000, 21000]);
  });

  it('no toma porciones, centímetros ni direcciones como precio', () => {
    expect(
      preciosEscritos('Mediana: 8 porciones, 30 cm. Carrera 7 # 17B - 66'),
    ).toEqual([]);
  });
});

describe('precioNoVerificado', () => {
  it('bloquea el "$200" del 3 dic 2026, que no salió de ninguna fuente', () => {
    const fuentes = ['Si cuánto sería', 'Mediana: de $30.000 a $40.000'];
    expect(
      precioNoVerificado(
        'La pizza mediana con esos ingredientes es de *$200* pesos.',
        fuentes,
      ),
    ).toBe(200);
  });

  it('bloquea un total que el modelo sumó por su cuenta', () => {
    const fuentes = ['Adicionales: Mediana $9.000', 'Mediana: $30.000'];
    expect(
      precioNoVerificado(
        'La base está en $30.000, con dos adicionales de $9.000 el total sería $48.000.',
        fuentes,
      ),
    ).toBe(48000);
  });

  it('deja pasar lo que devolvió una herramienta, en cualquier formato', () => {
    const fuentes = ['{"precio":23000}', 'Domicilio: 5 mil'];
    expect(
      precioNoVerificado(
        'La Tres Carnes personal vale *$23.000* y el domicilio $5.000.',
        fuentes,
      ),
    ).toBeNull();
  });

  it('una respuesta sin precios siempre pasa', () => {
    expect(precioNoVerificado('¿Te la anoto? 🍕', [])).toBeNull();
  });
});
