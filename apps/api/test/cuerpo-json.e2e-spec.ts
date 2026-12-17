import { Body, Controller, Module, Patch, Post } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { configurarApp } from '../src/configurar-app';

@Controller('admin')
class ControladorDeJuguete {
  @Patch('pedidos/:id')
  editar(@Body() body: unknown): unknown {
    return { body };
  }

  @Post('seguimiento/conversaciones/:id/archivos')
  archivo(@Body() body: { datos: string }): unknown {
    return { largo: body.datos.length };
  }
}

@Module({ controllers: [ControladorDeJuguete] })
class ModuloDeJuguete {}

describe('lectura del cuerpo JSON con configurarApp', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await NestFactory.create(ModuloDeJuguete, {
      logger: false,
      rawBody: true,
    });
    configurarApp(app);
    await app.init();
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('un PATCH normal (marcar entregado) llega con su cuerpo', async () => {
    const res = await request(app.getHttpServer())
      .patch('/admin/pedidos/abc')
      .send({ estado: 'entregado' });
    expect(res.body).toEqual({ body: { estado: 'entregado' } });
  });

  it('la ruta de archivos del chat admite más de 100 kb', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/seguimiento/conversaciones/abc/archivos')
      .send({ datos: 'a'.repeat(200_000) });
    expect(res.body).toEqual({ largo: 200_000 });
  });
});
