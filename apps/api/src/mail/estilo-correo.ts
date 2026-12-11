import { escaparHtml } from '../common/escapar-html';

/**
 * Marco común de todos los correos: la misma paleta del panel (POS) para que
 * un correo se vea como la aplicación. Los valores son los de `--pos-*` en
 * `apps/web/src/app/globals.css` (los clientes de correo no leen variables CSS).
 */
export const COLOR = {
  lateral: '#1a3a52',
  primario: '#ce370d',
  suave: '#fff1ea',
  acento: '#ffd93d',
  fondo: '#f5f4f1',
  superficie: '#ffffff',
  texto: '#1b2733',
  secundario: '#5b6772',
  borde: '#e3e1dc',
  aviso: '#8e5e0b',
  avisoSuave: '#fff5cc',
  verde: '#15803d',
  verdeSuave: '#dcfce7',
} as const;

const FUENTE =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const REDES = {
  whatsapp: 'https://wa.me/573157861208',
  facebook: 'https://www.facebook.com/Pizzeriahorebs/',
  instagram: 'https://www.instagram.com/pizzeria_horebs/',
};

export const dinero = (valor: number): string =>
  `$${valor.toLocaleString('es-CO')}`;

export const ETIQUETA = `margin:0;font-size:12px;font-weight:700;color:${COLOR.secundario};text-transform:uppercase;letter-spacing:0.5px;`;

export const ESPACIO = {
  corto: 8,
  normal: 16,
  amplio: 20,
  grande: 24,
} as const;

/** Una fila de contenido del correo, con el margen lateral de la tarjeta. */
export function fila(
  contenido: string,
  arriba: number = ESPACIO.normal,
): string {
  return `<tr><td style="padding:${arriba}px 28px 0;">${contenido}</td></tr>`;
}

/** Caja con borde para agrupar datos (cliente, pizza, etc.). */
export function caja(contenido: string, fondo: string = COLOR.fondo): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${fondo};border:1px solid ${COLOR.borde};border-radius:12px;"><tr><td style="padding:14px 16px;">${contenido}</td></tr></table>`;
}

export function boton(texto: string, url: string): string {
  return `<a href="${escaparHtml(url)}" style="display:inline-block;background-color:${COLOR.primario};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:12px;">${texto}</a>`;
}

function enlaceRed(nombre: string, url: string): string {
  return `<a href="${url}" style="display:inline-block;margin:0 10px;color:${COLOR.lateral};font-size:13px;font-weight:600;text-decoration:none;">${nombre}</a>`;
}

/** Texto plano → párrafos HTML (para los avisos que solo traen texto). */
export function parrafosDeTexto(texto: string): string {
  return texto
    .split('\n')
    .map((l) =>
      l.trim() === ''
        ? ''
        : `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:${COLOR.texto};">${escaparHtml(l)}</p>`,
    )
    .join('');
}

/** Encabezado azul de la marca, cuerpo en tarjeta blanca y pie con redes. */
export function envolverCorreo(datos: {
  titulo: string;
  cuerpo: string;
  pie?: string;
  redes?: boolean;
}): string {
  const redes = datos.redes
    ? `<tr><td style="padding:20px 28px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COLOR.borde};"><tr><td style="padding:16px 0 0;text-align:center;">${enlaceRed('WhatsApp', REDES.whatsapp)}${enlaceRed('Instagram', REDES.instagram)}${enlaceRed('Facebook', REDES.facebook)}</td></tr></table></td></tr>`
    : '';
  const pie = datos.pie
    ? `<p style="margin:0;font-size:12px;color:${COLOR.secundario};text-align:center;">${escaparHtml(datos.pie)}</p>`
    : '';
  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background-color:${COLOR.fondo};font-family:${FUENTE};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLOR.fondo};padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background-color:${COLOR.superficie};border:1px solid ${COLOR.borde};border-radius:16px;overflow:hidden;">
            <tr><td style="height:6px;line-height:6px;font-size:0;background-color:${COLOR.primario};">&nbsp;</td></tr>
            <tr>
              <td style="background-color:${COLOR.lateral};padding:22px 28px;">
                <p style="margin:0;color:${COLOR.acento};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Pizzería Horebs</p>
                <h1 style="margin:6px 0 0;color:#ffffff;font-size:21px;font-weight:800;line-height:1.25;">${escaparHtml(datos.titulo)}</h1>
              </td>
            </tr>
            ${datos.cuerpo}
            ${redes}
            <tr><td style="padding:18px 28px 24px;">${pie}</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
