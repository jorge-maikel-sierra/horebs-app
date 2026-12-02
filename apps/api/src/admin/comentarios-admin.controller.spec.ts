import { validarObjeto } from '../common/validacion';
import type { ComentariosInstagramService } from '../mensajeria/comentarios-instagram.service';
import { ComentariosAdminController } from './comentarios-admin.controller';
import {
  ESQUEMA_COMENTARIO_INSTAGRAM,
  ESQUEMA_OCULTAR_COMENTARIO,
} from './esquemas';

describe('ComentariosAdminController', () => {
  const servicio = {
    listarPublicaciones: jest.fn().mockResolvedValue([]),
    comentar: jest.fn().mockResolvedValue({ id: '1' }),
    responder: jest.fn().mockResolvedValue({ id: '2' }),
    ocultar: jest.fn().mockResolvedValue({ id: '3', oculto: true }),
    eliminar: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new ComentariosAdminController(
    servicio as unknown as ComentariosInstagramService,
  );

  it('delega cada acción en el service', async () => {
    await controller.listar();
    await controller.comentar('7', { texto: 'a' });
    await controller.responder('8', { texto: 'b' });
    await controller.ocultar('9', { oculto: true });
    await controller.eliminar('9');
    expect(servicio.comentar).toHaveBeenCalledWith('7', 'a');
    expect(servicio.responder).toHaveBeenCalledWith('8', 'b');
    expect(servicio.ocultar).toHaveBeenCalledWith('9', true);
    expect(servicio.eliminar).toHaveBeenCalledWith('9');
  });
});

describe('esquemas de comentarios', () => {
  it('texto: válido, vacío y campo desconocido', () => {
    expect(
      validarObjeto(ESQUEMA_COMENTARIO_INSTAGRAM, { texto: 'Hola' }),
    ).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_COMENTARIO_INSTAGRAM, { texto: ' ' }),
    ).toHaveLength(1);
    expect(
      validarObjeto(ESQUEMA_COMENTARIO_INSTAGRAM, { texto: 'a', extra: 1 }),
    ).toHaveLength(1);
  });

  it('oculto: booleano obligatorio y sin campos extra', () => {
    expect(
      validarObjeto(ESQUEMA_OCULTAR_COMENTARIO, { oculto: false }),
    ).toEqual([]);
    expect(
      validarObjeto(ESQUEMA_OCULTAR_COMENTARIO, { oculto: 'si' }),
    ).toHaveLength(1);
    expect(
      validarObjeto(ESQUEMA_OCULTAR_COMENTARIO, { oculto: true, x: 1 }),
    ).toHaveLength(1);
  });
});
