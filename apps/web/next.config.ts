import type { NextConfig } from "next";

// Orígenes externos a los que el sitio realmente necesita conectarse.
// Si se agrega una integración nueva (otro storage, otro dominio de
// imágenes, etc.) hay que sumarla acá o el navegador la va a bloquear.
const SUPABASE_ORIGIN = 'https://afvwtoseszjpudelxywn.supabase.co';
// Misma variable que ya usa el resto del sitio para hablarle a la API
// (apps/web/src/lib/admin-fetch.ts) — así, si el backend se migra de host
// (Railway, otra cuenta, etc.), alcanza con cambiar NEXT_PUBLIC_API_URL en
// Vercel, sin tocar código ni re-hardcodear esta URL de nuevo.
//
// A propósito SIN fallback: un valor por defecto silencioso fue la causa
// raíz de que el CSP apuntara meses a un dominio de Railway ya muerto
// (horebs-api-production.up.railway.app) sin que nadie lo notara hasta que
// el panel de admin quedó bloqueado por CORS. Mejor que el build truene acá
// a que un despliegue mal configurado llegue a producción en silencio.
if (!process.env.NEXT_PUBLIC_API_URL) {
  throw new Error(
    'Falta NEXT_PUBLIC_API_URL — definila en apps/web/.env.local (ver .env.local.example) o en las variables de entorno de Vercel antes de compilar.',
  );
}
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL;

// Google Tag Manager y el Pixel de Facebook cargan su propio script desde
// estos dominios. OJO: cualquier tag NUEVO que se agregue después desde la
// interfaz web de GTM (ej. un tag de otro proveedor) que llame a un host
// que no esté acá también va a quedar bloqueado por el CSP — hay que
// sumarlo a mano en este archivo, GTM no puede "saltarse" esta lista.
// googleads.g.doubleclick.net: la etiqueta de Google Ads carga ahí el
// script de conversión por vista (pagead/viewthroughconversion); estaba solo
// en connect-src y el navegador lo bloqueaba.
const SCRIPT_SRC_TAGS =
  'https://www.googletagmanager.com https://connect.facebook.net https://googleads.g.doubleclick.net';
// Beacons de medición: GA4/GTM, conversiones de Google Ads (doubleclick,
// googleadservices y el 1p-conversion de google.com) y el pixel de Facebook.
// Sin googleadservices y google.com el CSP bloquea el hit de conversión.
// google.com redirige el 1p-conversion al dominio del país (google.com.co)
// y el CSP también revisa el destino de la redirección.
const CONNECT_SRC_TAGS =
  'https://www.googletagmanager.com https://www.google-analytics.com https://analytics.google.com https://td.doubleclick.net https://googleads.g.doubleclick.net https://www.googleadservices.com https://www.google.com https://www.google.com.co https://www.facebook.com';

// PostHog (src/instrumentation-client.ts): manda los eventos al host de
// ingesta y baja sus extensiones (replay, encuestas) del host de assets
// de la misma región (us.i.posthog.com → us-assets.i.posthog.com). Opcional:
// sin la variable PostHog no se inicia y no hace falta abrir nada.
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? '';
const POSTHOG_ORIGINS = POSTHOG_HOST
  ? `${POSTHOG_HOST} ${POSTHOG_HOST.replace('.i.posthog.com', '-assets.i.posthog.com')}`
  : '';
// La barra de PostHog (ver los mapas de calor sobre el sitio) además le habla a
// la app de PostHog y carga de ahí y del proxy estilos, fuentes y medios.
// https://posthog.com/docs/advanced/content-security-policy
const POSTHOG_TOOLBAR_ORIGINS = POSTHOG_HOST
  ? `${POSTHOG_ORIGINS} https://*.posthog.com`
  : '';

// React usa eval() en modo dev para reconstruir stack traces (HMR, overlay
// de errores) — nunca en producción. Sin esto el CSP rompe `next dev`.
// En producción Vercel sirve Speed Insights desde el propio dominio
// (ruta con hash único), pero en dev carga directo de va.vercel-scripts.com.
const SCRIPT_SRC =
  process.env.NODE_ENV === 'development'
    ? `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com ${SCRIPT_SRC_TAGS} ${POSTHOG_TOOLBAR_ORIGINS}`
    : `script-src 'self' 'unsafe-inline' ${SCRIPT_SRC_TAGS} ${POSTHOG_TOOLBAR_ORIGINS}`;

// En dev, apps/web/.env.local apunta NEXT_PUBLIC_API_URL a localhost:3000
// (el NestJS local) en vez de la API de Railway.
const CONNECT_SRC =
  process.env.NODE_ENV === 'development'
    ? `connect-src 'self' ${SUPABASE_ORIGIN} ${API_ORIGIN} http://localhost:3000 https://vitals.vercel-insights.com https://va.vercel-scripts.com ${CONNECT_SRC_TAGS} ${POSTHOG_TOOLBAR_ORIGINS}`
    : `connect-src 'self' ${SUPABASE_ORIGIN} ${API_ORIGIN} https://vitals.vercel-insights.com https://va.vercel-scripts.com ${CONNECT_SRC_TAGS} ${POSTHOG_TOOLBAR_ORIGINS}`;

const CSP = [
  "default-src 'self'",
  SCRIPT_SRC,
  `style-src 'self' 'unsafe-inline' ${POSTHOG_TOOLBAR_ORIGINS}`,
  "img-src 'self' data: https:",
  `font-src 'self' data: ${POSTHOG_TOOLBAR_ORIGINS}`,
  `media-src 'self' ${SUPABASE_ORIGIN} ${POSTHOG_TOOLBAR_ORIGINS}`,
  CONNECT_SRC,
  // El noscript de GTM usa un <iframe> a este dominio. facebook.com se suma
  // porque fbevents.js, cuando su beacon normal a facebook.com/tr falla,
  // cae a un iframe/form-post de respaldo contra ese mismo dominio — los
  // hosts de Cloud Run/ECS que prueba antes cambian en cada redeploy de
  // Meta, así que esos sí se dejan bloquear a propósito (no hay forma
  // sostenible de listarlos). google.com es el iframe del mapa embebido de
  // /contacto (NEGOCIO.mapaEmbedUrl).
  "frame-src https://www.googletagmanager.com https://www.facebook.com https://www.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://www.facebook.com",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

const nextConfig: NextConfig = {
  // Versión con la que se compiló este bundle; ActualizarVersion la compara
  // con la del servidor para detectar una vista vieja en el celular.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? '' },
  images: {
    // Necesario para servir las portadas ilustradas del blog
    // (apps/web/public/blog/*.svg) vía next/image — Next bloquea SVG por
    // completo si no se habilita esto. El flag es global de `images`, así
    // que también cubre SVG que llegaran de los remotePatterns de abajo,
    // pero ninguno de esos orígenes hoy sirve SVG. Igual queda el sandbox
    // de la CSP como mitigación real contra un SVG con script embebido.
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'pizzeriahorebs.shop',
        pathname: '/wp-content/uploads/**',
      },
      {
        protocol: 'https',
        hostname: 'afvwtoseszjpudelxywn.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },
  // Marketing unificado: los enlaces guardados siguen funcionando (la query
  // string se conserva).
  async redirects() {
    return [
      ['informes', 'informes'],
      ['anuncios', 'meta'],
      ['google-ads', 'google'],
      ['campanas', 'campanas'],
    ].map(([vieja, nueva]) => ({
      source: `/admin/${vieja}`,
      destination: `/admin/marketing/${nueva}`,
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: SECURITY_HEADERS,
      },
      // El HTML siempre se revalida: el celular no debe servir una página de
      // un despliegue anterior. Los archivos con hash de /_next/static
      // conservan su caché larga.
      {
        source: '/((?!_next/static|_next/image).*)',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};

export default nextConfig;
