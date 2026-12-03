import { mapearPublicaciones } from './comentarios-instagram';

describe('mapearPublicaciones', () => {
  it('pasa publicaciones, comentarios y respuestas a la forma del API', () => {
    const res = mapearPublicaciones([
      {
        id: '1',
        caption: 'Pizza Horebs Especial',
        permalink: 'https://instagram.com/p/x',
        media_url: 'https://cdn/a.jpg',
        timestamp: '2026-12-01T10:00:00+0000',
        comments: {
          data: [
            {
              id: '10',
              text: 'precio?',
              username: 'ana',
              hidden: true,
              replies: {
                data: [{ id: '11', text: 'Hola', username: 'horebs' }],
              },
            },
          ],
        },
      },
    ]);
    expect(res).toEqual([
      {
        id: '1',
        descripcion: 'Pizza Horebs Especial',
        enlace: 'https://instagram.com/p/x',
        imagen: 'https://cdn/a.jpg',
        fecha: '2026-12-01T10:00:00+0000',
        comentarios: [
          {
            id: '10',
            texto: 'precio?',
            usuario: 'ana',
            fecha: null,
            oculto: true,
            respuestas: [
              {
                id: '11',
                texto: 'Hola',
                usuario: 'horebs',
                fecha: null,
                oculto: false,
              },
            ],
          },
        ],
      },
    ]);
  });

  it('una publicación sin comentarios ni datos opcionales no revienta', () => {
    expect(mapearPublicaciones([{ id: '2' }])).toEqual([
      {
        id: '2',
        descripcion: null,
        enlace: null,
        imagen: null,
        fecha: null,
        comentarios: [],
      },
    ]);
  });

  it('prefiere la miniatura (videos) sobre media_url', () => {
    const [p] = mapearPublicaciones([
      { id: '3', thumbnail_url: 't.jpg', media_url: 'v.mp4' },
    ]);
    expect(p.imagen).toBe('t.jpg');
  });
});
