import type { ProductoDto } from '../catalog/catalog.service';
import {
  preguntaDeAnuncio,
  textoPersonalizar,
  TEXTO_RESERVA,
  textoNegocio,
} from './preguntas-anuncio';

describe('preguntaDeAnuncio', () => {
  it.each([
    [
      '¿Se puede personalizar la pizza con ingredientes adicionales?',
      'personalizar',
    ],
    ['Quiero hacer una reserva.', 'reserva'],
    ['quisiera reservar para mañana', 'reserva'],
    ['qué adicionales tienen', 'personalizar'],
    ['Quiero una pizza para la novena', 'novena'],
    ['una pizza grande pa la novena', 'novena'],
  ])('"%s" → %s', (texto, esperada) => {
    expect(preguntaDeAnuncio(texto)).toBe(esperada);
  });

  it.each([
    '¿Puedo personalizar mi pizza en el combo?',
    'quiero una hawaiana mediana',
    '¿Cuál es el precio de la Horebs Especial?',
    'quiero el combo para la novena',
  ])('"%s" no es una de estas preguntas', (texto) => {
    expect(preguntaDeAnuncio(texto)).toBeNull();
  });
});

describe('textoPersonalizar', () => {
  const adicional = (nombre: string): ProductoDto =>
    ({
      nombre: `Adicional: ${nombre}`,
      variantes: [
        { id: `${nombre}-p`, nombre: 'Personal', precio: 5000 },
        { id: `${nombre}-m`, nombre: 'Mediana', precio: 9000 },
      ],
    }) as unknown as ProductoDto;

  it('lista los adicionales con los precios del catálogo', () => {
    const texto = textoPersonalizar([adicional('Jamón'), adicional('Piña')]);
    expect(texto).toContain('Personal $5.000');
    expect(texto).toContain('Mediana $9.000');
    expect(texto).toContain('jamón, piña');
  });

  it('sin adicionales cargados no inventa nada', () => {
    expect(textoPersonalizar([])).toBeNull();
  });
});

describe('TEXTO_RESERVA', () => {
  it('dice el horario de pedidos y de entregas del bot', () => {
    expect(TEXTO_RESERVA).toContain('11:00 a. m.');
    expect(TEXTO_RESERVA).toContain('4:00 p. m.');
    expect(TEXTO_RESERVA).toContain('30 minutos');
  });
});

describe('preguntas del anuncio sobre el negocio (6 dic 2026)', () => {
  it.each([
    '¿Pueden contarme algo más sobre el anuncio?',
    '¿Podrían darme más información del negocio?',
  ])('"%s" es la presentación del negocio', (texto) => {
    expect(preguntaDeAnuncio(texto)).toBe('negocio');
  });

  it('la presentación trae dirección, horario, domicilio y el combo si hay', () => {
    const texto = textoNegocio('🔥 *Combo Personal*: $21.900');
    expect(texto).toContain('Carrera 7 # 17B - 66');
    expect(texto).toContain('4:00pm');
    expect(texto).toContain('$5.000');
    expect(texto).toContain('Combo Personal');
    expect(textoNegocio(null)).not.toContain('Combo');
  });
});
