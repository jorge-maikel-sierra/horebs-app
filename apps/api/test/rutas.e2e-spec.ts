import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ROLES_KEY } from '../src/auth/roles.decorator';
import { AREA_POR_CONTROLADOR } from '../src/auth/areas';

/**
 * Red de seguridad de los refactors: arranca AppModule completo (si falta
 * un provider o hay un ciclo, `compile()` falla) y compara la tabla de rutas
 * con `rutas.snapshot.txt`. Mover código entre archivos no puede cambiar una
 * URL; un cambio de contrato se hace a propósito con
 * `ACTUALIZAR_RUTAS=1 npm run test:e2e`.
 *
 * Aislado de producción: antes de importar AppModule se sale del directorio
 * del API (así ConfigModule no lee el `.env` real) y se apunta Supabase a un
 * puerto cerrado.
 */
const SNAPSHOT = join(__dirname, 'rutas.snapshot.txt');
/**
 * Todo lo que un mesero puede pedirle al API. Si una ruta nueva le abre paso,
 * esta lista falla: agregarla es una decisión, no un descuido.
 */
const RUTAS_MESERO = [
  'GET /admin/mesas',
  'GET /admin/modulos',
  'GET /admin/perfil',
  'GET /admin/salon/pedidos',
  'PATCH /admin/salon/pedidos/:id',
  'POST /admin/salon/pedidos',
];
/** Lo mismo para un domiciliario: aquí se juegan las direcciones de los clientes. */
const RUTAS_DOMICILIARIO = [
  'DELETE /admin/push/suscripciones',
  'GET /admin/modulos',
  'GET /admin/perfil',
  'GET /admin/push/clave',
  'GET /admin/repartos',
  'PATCH /admin/repartos/:id',
  'PUT /admin/push/suscripciones',
];
/** La cocina ve la cola y mueve el pedido; nada de precios, clientes ni caja. */
const RUTAS_COCINA = [
  'GET /admin/cocina/pedidos',
  'GET /admin/modulos',
  'GET /admin/perfil',
  'PATCH /admin/cocina/pedidos/:id',
];
const TIEMPO_DE_ARRANQUE_MS = 30_000;

// `RequestMethod` es un enum numérico: el nombre se busca por valor.
const NOMBRE_METODO = new Map<unknown, string>(
  Object.entries(RequestMethod).map(([nombre, valor]) => [valor, nombre]),
);

function unir(...partes: unknown[]): string {
  const limpio = partes
    .filter((p): p is string => typeof p === 'string' && p !== '')
    .map((p) => p.replace(/^\/+|\/+$/g, ''))
    .filter((p) => p !== '');
  return `/${limpio.join('/')}`;
}

function rutasDe(clase: { prototype: object }, rol?: string): string[] {
  const base: unknown = Reflect.getMetadata(PATH_METADATA, clase);
  return Object.getOwnPropertyNames(clase.prototype).flatMap((nombre) => {
    const handler = Object.getOwnPropertyDescriptor(clase.prototype, nombre)
      ?.value as object | undefined;
    if (typeof handler !== 'function') return [];
    const metodo: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof metodo !== 'number') return [];
    if (rol) {
      const roles = Reflect.getMetadata(ROLES_KEY, handler) as
        string[] | undefined;
      if (!roles?.includes(rol)) return [];
    }
    const ruta: unknown = Reflect.getMetadata(PATH_METADATA, handler);
    return [`${NOMBRE_METODO.get(metodo)} ${unir(base, ruta)}`];
  });
}

describe('Tabla de rutas del API', () => {
  let actuales: string[];
  let delMesero: string[];
  let delDomiciliario: string[];
  let delaCocina: string[];
  let nombresDeControllers: string[];

  beforeAll(async () => {
    process.chdir(tmpdir());
    process.env.SUPABASE_URL = 'http://127.0.0.1:9';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'clave-falsa';
    // require y no import: tiene que cargarse DESPUÉS del chdir de arriba.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { AppModule } =
      require('../src/app.module') as typeof import('../src/app.module');
    /* eslint-enable @typescript-eslint/no-require-imports */
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const clases = new Set<{ prototype: object }>();
    for (const m of modulo.get(ModulesContainer).values()) {
      for (const c of m.controllers.values()) {
        if (c.metatype) clases.add(c.metatype);
      }
    }
    actuales = [...clases].flatMap((c) => rutasDe(c)).sort();
    delMesero = [...clases].flatMap((c) => rutasDe(c, 'mesero')).sort();
    delDomiciliario = [...clases]
      .flatMap((c) => rutasDe(c, 'domiciliario'))
      .sort();
    delaCocina = [...clases].flatMap((c) => rutasDe(c, 'cocina')).sort();
    nombresDeControllers = [...clases].map((c) => (c as { name: string }).name);
    await modulo.close();
    // Con la caché de ts-jest fría, compilar AppModule pasa de los 5 s de Jest.
  }, TIEMPO_DE_ARRANQUE_MS);

  it('coincide con el snapshot (ninguna URL cambió sin querer)', () => {
    if (process.env.ACTUALIZAR_RUTAS) {
      writeFileSync(SNAPSHOT, `${actuales.join('\n')}\n`);
    }
    const esperadas = readFileSync(SNAPSHOT, 'utf8').trim().split('\n');
    expect(actuales).toEqual(esperadas);
  });

  it('el mesero solo entra a las mesas y sus pedidos', () => {
    expect(delMesero).toEqual(RUTAS_MESERO);
  });

  it('el domiciliario solo entra a sus entregas y sus avisos', () => {
    expect(delDomiciliario).toEqual(RUTAS_DOMICILIARIO);
  });

  it('la cocina solo entra a su cola', () => {
    expect(delaCocina).toEqual(RUTAS_COCINA);
  });

  it('cada controller del mapa de áreas existe', () => {
    const faltan = Object.keys(AREA_POR_CONTROLADOR).filter(
      (n) => !nombresDeControllers.includes(n),
    );
    expect(faltan).toEqual([]);
  });
});
