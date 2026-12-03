import { BadRequestException } from '@nestjs/common';
import { validarObjeto } from '../common/validacion';
import { ESQUEMA_RESPUESTA_RAPIDA } from './esquemas';
import { normalizarAtajo } from './respuestas-rapidas.service';

describe('respuestas rápidas', () => {
  it('normaliza el atajo como se escribe en WhatsApp', () => {
    expect(normalizarAtajo(' /Catálogo ')).toBe('catalogo');
  });

  it.each(['', '/', 'dos palabras', 'a'.repeat(31)])(
    'rechaza el atajo %p',
    (atajo) => {
      expect(() => normalizarAtajo(atajo)).toThrow(BadRequestException);
    },
  );

  it('valida el cuerpo: válido, vacío y campo desconocido', () => {
    const valido = { atajo: 'horario', texto: 'hola' };

    expect(validarObjeto(ESQUEMA_RESPUESTA_RAPIDA, valido)).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_RESPUESTA_RAPIDA, { ...valido, texto: '' }),
    ).toHaveLength(1);
    expect(
      validarObjeto(ESQUEMA_RESPUESTA_RAPIDA, { ...valido, otro: 1 }),
    ).toHaveLength(1);
  });
});
