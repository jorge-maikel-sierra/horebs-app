// Versión desplegada del sitio. El navegador la compara con la que cargó
// (NEXT_PUBLIC_BUILD_ID) para saber si se quedó con una vista vieja.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  return Response.json(
    { version: process.env.VERCEL_GIT_COMMIT_SHA ?? '' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
