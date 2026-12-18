'use client';

import { useMemo, useState } from 'react';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import RequireRol from '@/components/RequireRol';
import { useRecurso } from '@/components/anuncios/use-recurso';
import GastosFijosEditor from '@/components/finanzas/GastosFijosEditor';
import ResultadoTotalWidget from '@/components/finanzas/ResultadoTotalWidget';
import Segmentado from '@/components/formulario/Segmentado';
import { PAGINA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import type { GastoFijo, ResultadoTotal } from '@/lib/finanzas.tipos';
import { calcularRango, etiquetaRango } from '@/lib/informes-rango';
import { useAviso } from '@/lib/use-aviso';

type Periodo = 'mes' | 'mes_pasado' | '7dias';
const OPCIONES = [
  { valor: 'mes', texto: 'Este mes' },
  { valor: 'mes_pasado', texto: 'Mes pasado' },
  { valor: '7dias', texto: '7 días' },
] as const satisfies readonly { valor: Periodo; texto: string }[];

function FinanzasInterna() {
  const { aviso, mostrar } = useAviso();
  const [periodo, setPeriodo] = useState<Periodo>('mes');
  const rango = useMemo(() => calcularRango(periodo), [periodo]);
  const resultado = useRecurso<ResultadoTotal>(
    `/admin/finanzas/resultado?desde=${rango.desde}&hasta=${rango.hasta}`,
    'No se pudo calcular la rentabilidad.',
  );
  const gastos = useRecurso<GastoFijo[]>('/admin/finanzas/gastos-fijos', 'No se pudieron cargar los gastos fijos.');

  return (
    <div className={`${PAGINA} space-y-5`}>
      <EncabezadoPagina
        titulo="Finanzas"
        detalle={etiquetaRango(rango.desde, rango.hasta)}
        accion={<Segmentado etiqueta="Período" valor={periodo} opciones={[...OPCIONES]} onCambiar={setPeriodo} />}
      />
      {resultado.error && <p role="alert" className="text-apoyo text-peligro">{resultado.error}</p>}
      {resultado.datos ? <ResultadoTotalWidget r={resultado.datos} /> : !resultado.error && <CargandoSkeleton filas={3} />}
      {gastos.datos ? (
        <GastosFijosEditor
          key={JSON.stringify(gastos.datos)}
          inicial={gastos.datos}
          onAviso={mostrar}
          onGuardado={() => {
            gastos.recargar();
            resultado.recargar();
          }}
        />
      ) : (
        !gastos.error && <CargandoSkeleton filas={2} />
      )}
      {gastos.error && <p role="alert" className="text-apoyo text-peligro">{gastos.error}</p>}
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}

export default function FinanzasPage() {
  return (
    <RequireRol roles={['admin']}>
      <FinanzasInterna />
    </RequireRol>
  );
}
