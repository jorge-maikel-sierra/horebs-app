import TiraMetricas from '@/components/marketing/TiraMetricas';
import { numeroO, porcentajeO } from '@/lib/marketing-formato';
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';

export default function ReputacionFidelidad({ metricas }: { metricas: MetricasMarketingDto }) {
  const { reputacion: r, fidelidad: f } = metricas;
  return (
    <div className="space-y-6">
      <TiraMetricas
        titulo="Reputación en Google"
        descripcion="Reseñas sincronizadas con el panel; la ficha puede tener más."
        metricas={[
          { clave: 'promedio', etiqueta: 'Calificación promedio', valor: numeroO(r.promedio), formula: 'Estrellas ÷ reseñas sincronizadas', lectura: `${numeroO(r.total)} reseñas` },
          { clave: 'nuevas', etiqueta: 'Reseñas del período', valor: numeroO(r.nuevas), formula: 'Creadas dentro del período', lectura: `Promedio ${numeroO(r.promedio_nuevas)}` },
          { clave: 'por100', etiqueta: 'Reseñas por cada 100 pedidos', valor: numeroO(r.nuevas_por_100_pedidos), formula: 'Reseñas nuevas ÷ pedidos × 100' },
          { clave: 'negativas', etiqueta: 'De 1 a 3 estrellas', valor: numeroO(r.negativas_nuevas), formula: 'En el período' },
          { clave: 'respondidas', etiqueta: 'Respondidas', valor: porcentajeO(r.respondidas_pct), formula: 'Respondidas ÷ sincronizadas' },
          { clave: 'demora', etiqueta: 'Horas hasta responder', valor: numeroO(r.horas_respuesta_mediana), formula: 'Mediana de las del período' },
        ]}
      />
      <TiraMetricas
        titulo="Programa de puntos"
        metricas={[
          { clave: 'ganados', etiqueta: 'Puntos entregados', valor: numeroO(f.puntos_ganados), formula: 'En el período' },
          { clave: 'canjeados', etiqueta: 'Puntos canjeados', valor: numeroO(f.puntos_canjeados), formula: 'En el período' },
          { clave: 'canje', etiqueta: 'Tasa de canje', valor: porcentajeO(f.canje_pct), formula: 'Canjeados ÷ entregados', lectura: 'Si es casi cero, el programa no está motivando a volver.' },
          { clave: 'saldo', etiqueta: 'Clientes que ya pueden canjear', valor: numeroO(f.clientes_con_saldo_canjeable), formula: `Saldo de ${f.minimo_canje} puntos o más`, lectura: 'Público listo para un recordatorio.' },
        ]}
      />
    </div>
  );
}
