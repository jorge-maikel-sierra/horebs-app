import {
  agruparPorZona,
  detectarZona,
  elegirDomiciliario,
  separarBarrios,
  type ZonaDomicilio,
} from './zonas-domicilio';
import { validarObjeto } from '../common/validacion';
import { ESQUEMA_ZONA_DOMICILIO, ESQUEMA_ZONA_PEDIDO } from './esquemas';

const ZONAS: ZonaDomicilio[] = [
  {
    id: 'z1',
    nombre: 'Norte',
    barrios: ['Los Olivos', 'Olivos II', 'El Cármen'],
  },
  { id: 'z2', nombre: 'Sur', barrios: ['Boca de Camarones'] },
];
const T0 = '2026-12-14T22:00:00.000Z';
const AHORA = new Date('2026-12-14T22:20:00.000Z');
const pedido = (
  id: string,
  direccion: string | null,
  min = 0,
  zona_id: string | null = null,
) => ({
  id,
  zona_id,
  direccion,
  created_at: new Date(Date.parse(T0) + min * 60_000).toISOString(),
});

describe('separarBarrios', () => {
  it('parte por coma o salto de línea y quita repetidos', () => {
    expect(separarBarrios('Los Olivos, los olivos\nEl Cármen;  ')).toEqual([
      'Los Olivos',
      'El Cármen',
    ]);
  });
});

describe('detectarZona', () => {
  it('encuentra el barrio sin importar tildes ni mayúsculas', () => {
    expect(detectarZona('Calle 5 # 3-2 barrio el carmen', ZONAS)?.id).toBe(
      'z1',
    );
  });
  it('gana el barrio más largo', () => {
    const zonas = [
      { id: 'a', nombre: 'A', barrios: ['Olivos'] },
      { id: 'b', nombre: 'B', barrios: ['Olivos II'] },
    ];
    expect(detectarZona('cra 1 olivos ii', zonas)?.id).toBe('b');
  });
  it('no confunde parte de una palabra', () => {
    expect(detectarZona('calle del olivosa', ZONAS)).toBeNull();
  });
  it('null sin dirección o sin coincidencia', () => {
    expect(detectarZona(null, ZONAS)).toBeNull();
    expect(detectarZona('Cra 7 # 17B', ZONAS)).toBeNull();
  });
});

describe('agruparPorZona', () => {
  it('junta de a dos o tres y deja solo al que está solo', () => {
    const grupos = agruparPorZona(
      [
        pedido('a', 'los olivos', 0),
        pedido('b', 'el carmen', 5),
        pedido('c', 'boca de camarones', 6),
      ],
      ZONAS,
      AHORA,
    );
    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({
      zona_id: 'z1',
      pedido_ids: ['a', 'b'],
      espera_min: 20,
    });
  });
  it('parte en salidas de máximo 3 y descarta la sobrante sola', () => {
    const pedidos = ['a', 'b', 'c', 'd'].map((id, i) =>
      pedido(id, 'los olivos', i),
    );
    const grupos = agruparPorZona(pedidos, ZONAS, AHORA);
    expect(grupos.map((g) => g.pedido_ids)).toEqual([['a', 'b', 'c']]);
  });
  it('respeta la zona que puso la caja sobre la dirección', () => {
    const grupos = agruparPorZona(
      [pedido('a', 'sin barrio', 0, 'z2'), pedido('b', 'boca de camarones', 1)],
      ZONAS,
      AHORA,
    );
    expect(grupos[0].pedido_ids).toEqual(['a', 'b']);
  });
});

describe('elegirDomiciliario', () => {
  it('elige al que lleva menos en la calle', () => {
    const activos = [{ nombre: 'Sisto' }, { nombre: 'Jailer' }];
    const cargas = new Map([['Sisto', 2]]);
    expect(elegirDomiciliario(activos, cargas)?.nombre).toBe('Jailer');
    expect(elegirDomiciliario([], cargas)).toBeNull();
  });
});

describe('esquemas de zonas', () => {
  it('zona: válida, inválida y campo desconocido', () => {
    expect(
      validarObjeto(ESQUEMA_ZONA_DOMICILIO, {
        nombre: 'Norte',
        barrios: 'A, B',
      }),
    ).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_ZONA_DOMICILIO, { barrios: 'A' }).length,
    ).toBeGreaterThan(0);
    expect(
      validarObjeto(ESQUEMA_ZONA_DOMICILIO, { nombre: 'N', x: 1 }).length,
    ).toBeGreaterThan(0);
  });
  it('zona del pedido: uuid, null, inválido y desconocido', () => {
    const ok = '8f6f3b1e-2b1a-4c1e-9d6a-1b2c3d4e5f60';
    expect(validarObjeto(ESQUEMA_ZONA_PEDIDO, { zona_id: ok })).toEqual([]);
    expect(validarObjeto(ESQUEMA_ZONA_PEDIDO, { zona_id: null })).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_ZONA_PEDIDO, { zona_id: 'x' }).length,
    ).toBeGreaterThan(0);
    expect(
      validarObjeto(ESQUEMA_ZONA_PEDIDO, { zona_id: null, y: 1 }).length,
    ).toBeGreaterThan(0);
  });
});
