import { BadRequestException } from '@nestjs/common';
import {
  cuerpoArchivo,
  exigirCanalAdmiteArchivo,
  leerArchivoSaliente,
  nombreSeguro,
  textoHistorialArchivo,
} from './archivo-saliente';

const PDF = Buffer.from('%PDF-1.4 contenido');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

describe('leerArchivoSaliente', () => {
  it('acepta un PDF y lo trata como documento', () => {
    const a = leerArchivoSaliente({
      nombre: 'menu.pdf',
      mime: 'application/pdf',
      datos_base64: PDF.toString('base64'),
    });
    expect(a.tipo).toBe('documento');
    expect(a.nombre).toBe('menu.pdf');
  });

  it('acepta un PNG y lo trata como imagen', () => {
    const a = leerArchivoSaliente({
      nombre: 'foto.png',
      mime: 'image/png',
      datos_base64: PNG.toString('base64'),
    });
    expect(a.tipo).toBe('imagen');
  });

  it('rechaza un tipo que Meta no acepta', () => {
    expect(() =>
      leerArchivoSaliente({
        nombre: 'a.webp',
        mime: 'image/webp',
        datos_base64: PNG.toString('base64'),
      }),
    ).toThrow(BadRequestException);
  });

  it('rechaza contenido que no es lo que dice el tipo', () => {
    expect(() =>
      leerArchivoSaliente({
        nombre: 'a.pdf',
        mime: 'application/pdf',
        datos_base64: Buffer.from('<html>').toString('base64'),
      }),
    ).toThrow('no coincide');
  });

  it('rechaza un archivo vacío', () => {
    expect(() =>
      leerArchivoSaliente({
        nombre: 'a.pdf',
        mime: 'application/pdf',
        datos_base64: '',
      }),
    ).toThrow('vacío');
  });

  it('rechaza una imagen de más de 5 MB', () => {
    const grande = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect(() =>
      leerArchivoSaliente({
        nombre: 'a.png',
        mime: 'image/png',
        datos_base64: grande.toString('base64'),
      }),
    ).toThrow('5 MB');
  });
});

describe('nombreSeguro', () => {
  it('quita la ruta y los caracteres raros', () => {
    expect(nombreSeguro('C:\\x\\../menú<1>.pdf', 'application/pdf')).toBe(
      'menú1.pdf',
    );
  });

  it('inventa un nombre si queda vacío', () => {
    expect(nombreSeguro('<>', 'image/png')).toBe('archivo.png');
  });
});

describe('canal y textos', () => {
  it('Instagram no admite PDF pero sí imágenes', () => {
    expect(() => exigirCanalAdmiteArchivo('instagram', 'documento')).toThrow(
      BadRequestException,
    );
    expect(() => exigirCanalAdmiteArchivo('instagram', 'imagen')).not.toThrow();
    expect(() =>
      exigirCanalAdmiteArchivo('messenger', 'documento'),
    ).not.toThrow();
  });

  it('el historial lleva la etiqueta que el panel sabe quitar', () => {
    expect(textoHistorialArchivo('imagen', '')).toBe('📎 Imagen');
    expect(textoHistorialArchivo('documento', 'Menú')).toBe(
      '📎 Documento: Menú',
    );
  });
});

describe('cuerpos de Meta', () => {
  const envio = {
    tipo: 'imagen' as const,
    nombre: 'a.png',
    url: 'https://u',
    leyenda: 'Hola',
  };

  it('WhatsApp: imagen con pie', () => {
    expect(cuerpoArchivo('whatsapp', '573001112233', envio)).toEqual({
      to: '573001112233',
      type: 'image',
      image: { link: 'https://u', caption: 'Hola' },
    });
  });

  it('WhatsApp: documento con nombre de archivo', () => {
    expect(
      cuerpoArchivo('whatsapp', '573001112233', {
        ...envio,
        tipo: 'documento',
        nombre: 'menu.pdf',
        leyenda: '',
      }),
    ).toEqual({
      to: '573001112233',
      type: 'document',
      document: { link: 'https://u', filename: 'menu.pdf', caption: undefined },
    });
  });

  it('Messenger: el PDF va como file', () => {
    expect(
      cuerpoArchivo('messenger', '123', { ...envio, tipo: 'documento' }),
    ).toEqual({
      recipient: { id: '123' },
      messaging_type: 'RESPONSE',
      message: {
        attachment: {
          type: 'file',
          payload: { url: 'https://u', is_reusable: false },
        },
      },
    });
  });
});
