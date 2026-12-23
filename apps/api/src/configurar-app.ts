import { INestApplication } from '@nestjs/common';
import { json, NextFunction, Request, Response } from 'express';
import { Reflector } from '@nestjs/core';
import { CacheControlInterceptor } from './common/cache-control.interceptor';
import { ContentTypeGuard } from './common/content-type.guard';
import { DeprecacionInterceptor } from './common/deprecacion.interceptor';
import { ProblemDetailsFilter } from './common/problem-details.filter';
import { UbicacionInterceptor } from './common/ubicacion.interceptor';

const RUTA_ARCHIVOS_CHAT =
  /^\/admin\/seguimiento\/conversaciones\/[^/]+\/archivos$/;
const LIMITE_ARCHIVOS_CHAT = '14mb';

/** Cabeceras que el navegador solo deja leer a un fetch de otro origen si se exponen. */
const CABECERAS_EXPUESTAS = ['Location', 'Deprecation', 'Link', 'Retry-After'];

/**
 * CORS: FRONTEND_URL admite una lista separada por comas (dominio propio,
 * subdominio www, la URL de Vercel, etc.). Fuera de producción el front puede
 * levantar en cualquier puerto (si el 3001 está ocupado, Next salta al
 * siguiente), así que se acepta cualquier localhost además de FRONTEND_URL.
 */
function origenesPermitidos(): (string | RegExp)[] {
  const frontendUrls = (process.env.FRONTEND_URL ?? 'http://localhost:3001')
    .split(',')
    .map((url) => url.trim());
  return process.env.NODE_ENV === 'production'
    ? frontendUrls
    : [...frontendUrls, /^http:\/\/localhost:\d+$/];
}

/**
 * Todo lo que define el contrato HTTP del API, en un solo lugar: lo usan
 * `main.ts` y el e2e del contrato, así no pueden divergir.
 */
export function configurarApp(app: INestApplication): void {
  // Foto o PDF del chat en base64: solo esa ruta sube del límite de 100 kb.
  // Va antes que el parser por defecto de Nest, que respeta un body ya leído.
  // Middleware de función (no `app.use(regex, ...)`): con la regex como ruta,
  // Express 5 dejaba el body de TODAS las demás rutas sin leer.
  const jsonArchivos = json({ limit: LIMITE_ARCHIVOS_CHAT });
  app.use((req: Request, res: Response, next: NextFunction) =>
    RUTA_ARCHIVOS_CHAT.test(req.path) ? jsonArchivos(req, res, next) : next(),
  );
  app.enableCors({
    origin: origenesPermitidos(),
    credentials: true,
    exposedHeaders: CABECERAS_EXPUESTAS,
  });

  // Todo error sale como Problem Details (RFC 9457).
  app.useGlobalFilters(new ProblemDetailsFilter());
  // 415 si un POST/PUT/PATCH trae un body que no es JSON (RFC 9110).
  app.useGlobalGuards(new ContentTypeGuard());
  // Location en los 201 que apuntan a un recurso, y Cache-Control en todo.
  const reflector = app.get(Reflector);
  app.useGlobalInterceptors(
    new CacheControlInterceptor(reflector),
    new UbicacionInterceptor(reflector),
    new DeprecacionInterceptor(reflector),
  );
}
