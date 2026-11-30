import Link from 'next/link';
import Panel from '@/components/informes/Panel';
import type { InformeDto } from '@/components/informes/informes.tipos';
import { numeroO, pesosO, porcentajeO, razonO } from '@/lib/marketing-formato';
import type { EconomiaPublicidad } from '@/lib/marketing-indicadores';
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';
import { dividir, type CanalPagado } from '@/lib/marketing-resumen';

type Etapa = {
  nombre: string;
  objetivo: string;
  metricas: [string, string][];
  tacticas: string;
  /** Lo que haría falta para ver la etapa completa. */
  sinMedir: string;
  href: string;
};

const total = (canales: CanalPagado[], f: (c: CanalPagado) => number | null) =>
  canales.reduce((s, c) => s + (f(c) ?? 0), 0);

function etapasDeAdquisicion(canales: CanalPagado[], e: EconomiaPublicidad): Etapa[] {
  // Las difusiones van a quien ya es cliente: no son alcance ni clics.
  const anuncios = canales.filter((c) => c.clave !== 'propias');
  const impresiones = total(anuncios, (c) => c.impresiones);
  const clics = total(anuncios, (c) => c.clics);
  const inversion = total(anuncios, (c) => c.inversion);
  const cpm = dividir(inversion, impresiones);
  return [
    {
      nombre: '1. Atracción',
      objetivo: 'Que Riohacha vea la pizza de la casa',
      metricas: [
        ['Impresiones pagadas', numeroO(impresiones)],
        ['CPM', pesosO(cpm === null ? null : cpm * 1000)],
        ['Inversión en anuncios', pesosO(inversion)],
      ],
      tacticas: 'Video corto de la Especial y la Hawaiana, segmentado a la zona urbana.',
      sinMedir: 'Alcance del período, alcance orgánico, seguidores y ficha de Google (vistas, llamadas, cómo llegar).',
      href: '/admin/marketing/meta',
    },
    {
      nombre: '2. Interés',
      objetivo: 'Que quien lo vio haga clic',
      metricas: [
        ['Clics', numeroO(clics)],
        ['CTR', razonO(dividir(clics, impresiones))],
        ['CPC', pesosO(dividir(inversion, clics))],
      ],
      tacticas: 'Rotar creativos cuando baje el CTR; excluir búsquedas sin intención de compra.',
      sinMedir: 'Visitas, vista de producto, carrito y checkout de la web; búsqueda orgánica.',
      href: '/admin/marketing/google',
    },
    {
      nombre: '3. Conversión',
      objetivo: 'Que la intención termine en pedido',
      metricas: [
        ['Pedidos atribuidos', numeroO(e.pedidosAtribuidos)],
        ['Costo por pedido atribuido', pesosO(e.cpa)],
        ['ROAS atribuido', e.roas === null ? '—' : `${numeroO(e.roas)}x`],
      ],
      tacticas: 'Registrar el origen en cada pedido de caja; responder rápido el chat.',
      sinMedir: 'Tiempo de primera respuesta y abandono del checkout web.',
      href: '/admin/marketing?vista=canales',
    },
  ];
}

function etapaBot(informe: InformeDto): Etapa[] {
  const b = informe.bot;
  if (!b) return [];
  return [
    {
      nombre: '4. Chat a pedido (bots)',
      objetivo: 'Cerrar en WhatsApp, Messenger e Instagram',
      metricas: [
        ['Conversaciones', numeroO(b.conversaciones)],
        ['Pedidos del bot', numeroO(b.pedidos)],
        ['Conversión', razonO(b.conversaciones ? b.conversion : null)],
        ['Pasadas a una persona', numeroO(b.derivaciones)],
      ],
      tacticas: 'Revisar dónde se derivan y las preguntas que no cierran.',
      sinMedir: 'Cuántas llegan a carrito y cuántas rescata el mensaje de seguimiento.',
      href: '/admin/marketing/informes?vista=bots',
    },
  ];
}

function etapasDeRetencion(m: MetricasMarketingDto): Etapa[] {
  const c = m.ciclo_vida;
  return [
    {
      nombre: '5. Recompra',
      objetivo: 'Que el cliente nuevo vuelva',
      metricas: c.recompra.map((r) => [`Vuelven en ${r.dias} días`, porcentajeO(r.pct)]),
      tacticas: 'Mensaje antes del día 30 a quien compró una sola vez.',
      sinMedir: 'Aperturas y respuestas de las difusiones.',
      href: '/admin/marketing/campanas',
    },
    {
      nombre: '6. Lealtad',
      objetivo: 'Que compre seguido y valga más',
      metricas: [
        ['Base que ha repetido', porcentajeO(c.con_recompra_pct)],
        ['Pedidos por activo (90 días)', numeroO(c.pedidos_por_activo_90d)],
        ['LTV a 12 meses', pesosO(c.valor_vida.valor_12m)],
        ['Canje de puntos', porcentajeO(m.fidelidad.canje_pct)],
      ],
      tacticas: 'Avisar a quien ya puede canjear; cuidar al 20% que más compra.',
      sinMedir: 'Satisfacción después de la entrega.',
      href: '/admin/clientes',
    },
    {
      nombre: '7. Recomendación',
      objetivo: 'Que el cliente traiga otros',
      metricas: [
        ['Calificación en Google', numeroO(m.reputacion.promedio)],
        ['Reseñas del período', numeroO(m.reputacion.nuevas)],
        ['Reseñas por 100 pedidos', numeroO(m.reputacion.nuevas_por_100_pedidos)],
      ],
      tacticas: 'QR de reseña en la caja y en el empaque.',
      sinMedir: 'Referidos y menciones en redes.',
      href: '/admin/resenas',
    },
  ];
}

export default function SeccionEmbudos({
  informe,
  canales,
  economia,
  metricas,
  calculando,
}: {
  informe: InformeDto;
  canales: CanalPagado[];
  economia: EconomiaPublicidad;
  metricas: MetricasMarketingDto | null;
  calculando: boolean;
}) {
  const etapas = [
    ...etapasDeAdquisicion(canales, economia),
    ...etapaBot(informe),
    ...(metricas ? etapasDeRetencion(metricas) : []),
  ];
  return (
    <ol className="mt-5 grid gap-4 @3xl:grid-cols-2 @6xl:grid-cols-3">
      {etapas.map((e) => (
        <li key={e.nombre} className="flex">
          <Panel className="flex-1" titulo={e.nombre} subtitulo={e.objetivo}>
            <dl className="space-y-1.5">
              {e.metricas.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3 text-sm">
                  <dt className="text-zinc-600 dark:text-zinc-400">{k}</dt>
                  <dd className="font-bold text-zinc-900 tabular-nums dark:text-zinc-50">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-zinc-800 dark:text-zinc-200">
              <strong>Qué hacer:</strong> {e.tacticas}
            </p>
            <p className="mt-2 rounded-lg border border-dashed border-zinc-300 p-2 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
              <strong>Todavía no se mide:</strong> {e.sinMedir}
            </p>
            <Link href={e.href} className="mt-3 inline-block text-sm font-semibold text-accent-ink hover:underline print:hidden">
              Ver detalle →
            </Link>
          </Panel>
        </li>
      ))}
      {calculando &&
        ['recompra', 'lealtad', 'recomendacion'].map((clave) => (
          <li key={clave} aria-hidden="true" className="skeleton h-80 rounded-3xl" />
        ))}
    </ol>
  );
}
