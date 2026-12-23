export const NEGOCIO = {
  nombre: 'Pizzería Horebs',
  direccion: 'Carrera 7 # 17B - 66, Riohacha, La Guajira',
  horario: 'Lunes a domingo, de 4:00 p. m. a 11:00 p. m.',
  // El mismo horario en horas de 24 h (hora de Colombia), para calcular
  // si el local está abierto ahora.
  horaApertura: 16,
  horaCierre: 23,
  // Costo fijo del domicilio en el checkout web. Debe coincidir con
  // COSTO_DOMICILIO_DEFAULT de apps/api/src/common/costos.ts, que es el que
  // realmente se cobra; acá solo se usa para mostrarlo en textos.
  costoDomicilio: 5000,
  // Productos cuyo precio ya trae el domicilio (Combo Personal de diciembre
  // 2026). Espejo de SLUGS_DOMICILIO_INCLUIDO en apps/api/src/common/costos.ts,
  // que es el que decide el cobro; acá solo se usa para mostrar el total.
  productosConDomicilioIncluido: ['Combo Personal'] as readonly string[],
  // Hasta dónde llega el domicilio (confirmado por el dueño, 20 nov 2026;
  // COBERTURA_DOMICILIO en apps/api/src/common/contacto.ts).
  coberturaDomicilio: 'toda la zona urbana de Riohacha',
  // TIEMPO_ENTREGA_APROX en el mismo archivo del API (dueño, 3 dic 2026).
  tiempoEntrega: 'unos 30 minutos',
  whatsapp: '+57 315 786 1208',
  whatsappNumero: '573157861208',
  sitio: 'pizzeriahorebs.shop',
  facebook: 'https://www.facebook.com/Pizzeriahorebs/',
  instagram: 'https://www.instagram.com/pizzeria_horebs/',
  googleReviews: 'https://maps.app.goo.gl/PmwBm7nKNSZzJQVS8',
  // Coordenadas reales del local, tomadas del mismo embed de Google Maps
  // de abajo (parámetros 2d/3d de la URL) — no son un valor inventado.
  latitud: 11.540325688658731,
  longitud: -72.90701922494681,
  // Datos reales de transferencia (Banco Nu) — el negocio usa la llave en
  // vez de un número de cuenta clásico, así funciona Nu Colombia.
  transferencia: { banco: 'Nu', llave: '1118843420' },
  mapaEmbedUrl:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3909.1607260211836!2d-72.90701922494681!3d11.540325688658731!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e8b63a7f012a7bb%3A0xf3f4f7f37d7db7fd!2sPizzeria%20Horebs!5e0!3m2!1ses-419!2sco!4v1786170150699!5m2!1ses-419!2sco',
} as const;

export function whatsappUrl(mensaje: string) {
  return `https://wa.me/${NEGOCIO.whatsappNumero}?text=${encodeURIComponent(mensaje)}`;
}
