'use client';

import BotonCopiar from '@/components/BotonCopiar';
import Panel from '@/components/informes/Panel';
import { numero, pct, pesos, type Metricas, type TableroAds } from '@/components/google-ads/google-ads.tipos';
import { formatPrecio } from '@/lib/formato';

function Comparativo({ titulo, m }: { titulo: string; m: Metricas }) {
  return (
    <div className="rounded-control bg-fondo p-3">
      <p className="text-nota font-semibold text-tinta-2">{titulo}</p>
      <p className="mt-1 text-titular text-tinta tabular-nums">{formatPrecio(m.gasto)}</p>
      <p className="text-nota text-tinta-2 tabular-nums">
        {m.clics} clics · CTR {pct(m.ctr)} · {numero(m.conversiones)} conv. · CPA {pesos(m.cpa)}
      </p>
    </div>
  );
}

export default function SeccionTerminos({ t }: { t: TableroAds }) {
  const x = t.terminos;
  // Formato de negativas de Google Ads: una por línea, en concordancia de frase.
  const negativas = x.candidatas_negativas.map((n) => `"${n}"`).join('\n');
  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-3 @3xl:grid-cols-2">
        <Comparativo titulo="Búsquedas de marca (Horebs)" m={x.marca} />
        <Comparativo titulo="Búsquedas genéricas" m={x.generico} />
      </div>
      <p className="text-nota text-tinta-2">
        La marca convierte mejor porque esa gente ya iba a comprar: juzga la campaña por las genéricas.
        {x.gasto_sin_termino !== null &&
          ` Google no muestra el término de ${pct(x.gasto_sin_termino)} del gasto (búsquedas de poco volumen).`}
      </p>

      <Panel
        titulo="Candidatas a negativa"
        subtitulo="Términos sin conversiones, con 3 clics o más, que no son de marca"
        accion={negativas ? <BotonCopiar texto={negativas} /> : undefined}
      >
        {x.candidatas_negativas.length === 0 ? (
          <p className="text-apoyo text-tinta-2">Nada por excluir con los datos de este período.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {x.candidatas_negativas.map((n) => (
              <li key={n} className="rounded-full bg-peligro-suave px-3 py-1 text-apoyo text-peligro">
                {n}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-nota text-tinta-2">
          Antes de excluir, revisa que no sea alguien buscando pizza a domicilio con otras palabras.
        </p>
      </Panel>

      <Panel titulo="Búsquedas que activaron los anuncios" subtitulo="Las 50 de más gasto">
        {x.lista.length === 0 ? (
          <p className="text-apoyo text-tinta-2">Sin búsquedas con datos en este período.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-apoyo tabular-nums">
              <thead>
                <tr className="border-b border-linea text-left text-nota text-tinta-2">
                  <th scope="col" className="py-2 pr-3 font-semibold">Búsqueda</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Gasto</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Clics</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">CTR</th>
                  <th scope="col" className="py-2 text-right font-semibold">Conv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {x.lista.map((b) => (
                  <tr key={b.termino} className="text-tinta">
                    <td className="py-2 pr-3">
                      {b.termino}
                      {b.marca && <span className="ml-2 rounded bg-relleno px-1.5 text-nota font-semibold text-tinta">marca</span>}
                      {b.candidata_negativa && <span className="ml-2 rounded bg-peligro-suave px-1.5 text-nota font-semibold text-peligro">negativa</span>}
                      {b.estado === 'EXCLUDED' && <span className="ml-2 text-nota text-tinta-2">ya excluida</span>}
                    </td>
                    <td className="py-2 pr-3 text-right">{formatPrecio(b.gasto)}</td>
                    <td className="py-2 pr-3 text-right">{b.clics}</td>
                    <td className="py-2 pr-3 text-right">{pct(b.ctr)}</td>
                    <td className="py-2 text-right">{numero(b.conversiones)}</td>
                  </tr>
                ))}
                {x.resto.terminos > 0 && (
                  <tr className="text-tinta-2">
                    <td className="py-2 pr-3">Otras {x.resto.terminos} búsquedas</td>
                    <td className="py-2 pr-3 text-right">{formatPrecio(x.resto.gasto)}</td>
                    <td className="py-2 pr-3 text-right">{x.resto.clics}</td>
                    <td className="py-2 pr-3 text-right">{pct(x.resto.ctr)}</td>
                    <td className="py-2 text-right">{numero(x.resto.conversiones)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
