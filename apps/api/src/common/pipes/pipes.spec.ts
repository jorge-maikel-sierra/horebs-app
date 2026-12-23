import { BadRequestException } from '@nestjs/common';
import { texto } from '../validacion';
import { CanalMetaPipe } from './canal-meta.pipe';
import { FechaPipe } from './fecha.pipe';
import { IdMetaPipe } from './id-meta.pipe';
import { LimitePipe } from './limite.pipe';
import { MarcaTiempoPipe } from './marca-tiempo.pipe';
import { ValidarBodyPipe } from './validar-body.pipe';

describe('LimitePipe', () => {
  const pipe = new LimitePipe(100);
  it('sin valor devuelve undefined', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform('')).toBeUndefined();
  });
  it('acepta enteros dentro del rango', () => {
    expect(pipe.transform('25')).toBe(25);
  });
  it.each(['0', '-3', 'abc', '1.5', '101', 'NaN'])('rechaza %s', (v) => {
    expect(() => pipe.transform(v)).toThrow(BadRequestException);
  });
});

describe('FechaPipe', () => {
  const pipe = new FechaPipe('desde');
  it('acepta una fecha real y deja pasar la ausencia', () => {
    expect(pipe.transform('2026-10-27')).toBe('2026-10-27');
    expect(pipe.transform(undefined)).toBeUndefined();
  });
  it('rechaza fechas inexistentes con el nombre del parámetro', () => {
    expect(() => pipe.transform('2026-02-31')).toThrow(/"desde"/);
  });
});

describe('ValidarBodyPipe', () => {
  const pipe = new ValidarBodyPipe({ nombre: texto() });
  it('devuelve el body si es válido', () => {
    const body = { nombre: 'Ana' };
    expect(pipe.transform(body)).toBe(body);
  });
  it('lanza 400 con errores[] y un mensaje legible', () => {
    try {
      pipe.transform({ nombre: '', extra: 1 });
      fail('debía lanzar');
    } catch (e) {
      const cuerpo = (e as BadRequestException).getResponse() as {
        message: string;
        errores: unknown[];
      };
      expect(cuerpo.errores).toHaveLength(2);
      expect(cuerpo.message).toContain('"nombre"');
    }
  });
});

describe('CanalMetaPipe', () => {
  const pipe = new CanalMetaPipe();
  it('acepta messenger e instagram', () => {
    expect(pipe.transform('messenger')).toBe('messenger');
    expect(pipe.transform('instagram')).toBe('instagram');
  });
  it.each(['whatsapp', 'web', 'pos', '', 'otro'])('rechaza %s', (v) => {
    expect(() => pipe.transform(v)).toThrow(BadRequestException);
  });
});

describe('IdMetaPipe', () => {
  const pipe = new IdMetaPipe();
  it('acepta ids numéricos de Instagram', () => {
    expect(pipe.transform('17895695668004550')).toBe('17895695668004550');
  });
  it.each(['', 'abc', '12/34', '1 2', '../me', '9'.repeat(31)])(
    'rechaza %s',
    (v) => {
      expect(() => pipe.transform(v)).toThrow(BadRequestException);
    },
  );
});

describe('MarcaTiempoPipe', () => {
  const pipe = new MarcaTiempoPipe('antes');

  it('acepta un instante ISO con zona y deja pasar el vacío', () => {
    expect(pipe.transform('2026-12-10T22:00:00.123Z')).toBe(
      '2026-12-10T22:00:00.123Z',
    );
    expect(pipe.transform('2026-12-10T17:00:00-05:00')).toBe(
      '2026-12-10T17:00:00-05:00',
    );
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform('')).toBeUndefined();
  });

  it('rechaza lo que no es un instante con zona', () => {
    expect(() => pipe.transform('2026-12-10')).toThrow(BadRequestException);
    expect(() => pipe.transform('2026-13-45T99:00:00Z')).toThrow(
      BadRequestException,
    );
    expect(() => pipe.transform('ayer')).toThrow(BadRequestException);
  });
});
