import Icono from '@/components/tienda/Icono';
import WhatsappCta from '@/components/WhatsappCta';
import { ENLACE, TARJETA } from '@/components/tienda/estilos';
import { FAQS, PREGUNTAS_DESTACADAS } from '@/lib/faqs';
import { whatsappUrl } from '@/lib/negocio';

const RESUMEN =
  'flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-control px-5 py-3 text-titular [&::-webkit-details-marker]:hidden';

function Pregunta({ pregunta, respuesta }: (typeof FAQS)[number]) {
  return (
    <details className="group/p border-t border-linea first:border-t-0">
      <summary className={RESUMEN}>
        {pregunta}
        <span className="text-tinta-2 transition-transform duration-200 group-open/p:rotate-180 motion-reduce:transition-none">
          <Icono nombre="abajo" />
        </span>
      </summary>
      <p className="px-5 pb-5 text-tinta-2">{respuesta}</p>
    </details>
  );
}

/** Con <details>: abre sin JavaScript y el navegador encuentra el texto al buscar en la página. */
export default function Preguntas() {
  const otras = FAQS.slice(PREGUNTAS_DESTACADAS);
  return (
    <section aria-labelledby="titulo-faq" className="mt-10">
      <h2 id="titulo-faq" className="text-titulo-hoja">
        Preguntas frecuentes
      </h2>
      <div className={`${TARJETA} mt-3`}>
        {FAQS.slice(0, PREGUNTAS_DESTACADAS).map((f) => (
          <Pregunta key={f.pregunta} {...f} />
        ))}
        <details className="group/mas border-t border-linea">
          <summary className={`${RESUMEN} text-acento-tinta group-open/mas:hidden`}>
            Ver {otras.length} preguntas más
          </summary>
          {otras.map((f) => (
            <Pregunta key={f.pregunta} {...f} />
          ))}
        </details>
      </div>
      <p className="mt-3 text-apoyo text-tinta-2">
        ¿Tienes otra duda?{' '}
        <WhatsappCta href={whatsappUrl('¡Hola! Tengo una pregunta.')} className={ENLACE}>
          Escríbenos por WhatsApp
        </WhatsappCta>
      </p>
    </section>
  );
}
