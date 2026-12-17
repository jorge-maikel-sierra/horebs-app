import { BOTON_TEXTO } from '@/components/formulario/estilos';
import Link from 'next/link';
import { pct, pesos, veces } from '@/components/google-ads/google-ads.tipos';
import Panel from '@/components/informes/Panel';
import { formatPrecio } from '@/lib/formato';
import { dividir, type CanalPagado } from '@/lib/marketing-resumen';

const POR_MIL = 1000;
const NUM = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const num = (v: number | null) => (v === null ? '—' : NUM.format(v));

const CORTO: Record<CanalPagado['clave'], string> = { meta: 'Meta', google: 'Google', propias: 'Propias' };

const FILAS: [string, (c: CanalPagado) => string][] = [
  ['Inversión', (c) => formatPrecio(c.inversion)],
  ['Impresiones o destinatarios', (c) => num(c.impresiones)],
  ['Clics', (c) => num(c.clics)],
  ['CTR', (c) => pct(dividir(c.clics, c.impresiones))],
  ['CPC', (c) => pesos(dividir(c.inversion, c.clics))],
  [
    'CPM',
    (c) => {
      const cpm = c.clave === 'propias' ? null : dividir(c.inversion, c.impresiones);
      return pesos(cpm === null ? null : cpm * POR_MIL);
    },
  ],
  ['Conversaciones o conversiones', (c) => num(c.contactos)],
  ['Costo por conversación o conversión', (c) => pesos(dividir(c.inversion, c.contactos))],
  ['Pedidos atribuidos', (c) => num(c.pedidos)],
  ['Ventas atribuidas', (c) => formatPrecio(c.ventas)],
  ['Costo por pedido atribuido', (c) => pesos(c.inversion > 0 ? dividir(c.inversion, c.pedidos) : null)],
  ['Retorno atribuido (ROAS)', (c) => veces(c.inversion > 0 ? c.ventas / c.inversion : null)],
];

/** Barras proporcionales a la primera etapa; el porcentaje es sobre la etapa anterior. */
function Embudo({ canal }: { canal: CanalPagado }) {
  const etapas = [
    { nombre: canal.clave === 'propias' ? 'Destinatarios' : 'Impresiones', valor: canal.impresiones },
    { nombre: 'Clics', valor: canal.clics },
    { nombre: canal.nombreContactos, valor: canal.contactos },
    { nombre: 'Pedidos atribuidos', valor: canal.pedidos },
  ].flatMap((e) => (e.valor === null ? [] : [{ nombre: e.nombre, valor: e.valor }]));
  const max = Math.max(1, ...etapas.map((e) => e.valor));
  return (
    <Panel
      titulo={canal.nombre}
      accionEnLinea
      accion={
        <Link href={canal.href} className={`${BOTON_TEXTO} -my-2.5 -mr-3 print:hidden`}>
          Ver detalle
        </Link>
      }
    >
      <ol className="space-y-3">
        {etapas.map((e, i) => (
          <li key={e.nombre}>
            <div className="flex items-baseline justify-between gap-3 text-apoyo">
              <span className="text-tinta">{e.nombre}</span>
              <span className="text-right tabular-nums">
                <strong className="text-tinta">{num(e.valor)}</strong>
                {i > 0 && (
                  <span className="ml-2 text-nota text-tinta-2">
                    {pct(dividir(e.valor, etapas[i - 1].valor))}
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-r-[4px] bg-relleno">
              <div
                className="h-full origin-left rounded-r-[4px] bg-[#2a78d6] transition-[width] duration-500 motion-reduce:transition-none dark:bg-[#3987e5]"
                style={{ width: `${Math.max(e.valor > 0 ? 1 : 0, (e.valor / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export default function SeccionCanales({ canales }: { canales: CanalPagado[] }) {
  return (
    <div className="mt-5 space-y-4">
      <Panel titulo="Comparativo de canales pagados" subtitulo="La misma métrica, lado a lado">
        <div className="overflow-x-auto">
          <table className="w-full text-nota @xl:text-sm">
            <thead>
              <tr className="border-b border-linea text-nota text-tinta-2">
                <th scope="col" className="py-2 pr-3 text-left font-semibold">Métrica</th>
                {canales.map((c) => (
                  <th key={c.clave} scope="col" className="px-1.5 py-2 text-right font-semibold @xl:px-3">
                    <span className="@xl:hidden">{CORTO[c.clave]}</span>
                    <span className="hidden @xl:inline">{c.nombre}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FILAS.map(([nombre, valor]) => (
                <tr key={nombre} className="border-b border-linea last:border-0">
                  <th scope="row" className="py-2.5 pr-3 text-left font-medium text-tinta">{nombre}</th>
                  {canales.map((c) => (
                    <td key={c.clave} className="px-1.5 py-2.5 text-right font-semibold text-tinta tabular-nums @xl:px-3">
                      {valor(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-nota text-tinta-2">
          Meta cuenta clics en el enlace y conversaciones iniciadas; Google, sus propias conversiones (un clic a
          WhatsApp no es una venta). Los pedidos atribuidos son un piso: muchos llegan sin origen.
        </p>
      </Panel>
      <div className="grid gap-4 @4xl:grid-cols-3">
        {canales.map((c) => (
          <Embudo key={c.clave} canal={c} />
        ))}
      </div>
    </div>
  );
}
