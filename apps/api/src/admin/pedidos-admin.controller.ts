import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Put,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { PedidosComprobantesService } from '../pedidos/pedidos-comprobantes.service';
import { PedidosAdminService } from './pedidos-admin.service';
import { AsignacionDomiciliarioService } from './asignacion-domiciliario.service';
import { ZonasDomicilioService } from './zonas-domicilio.service';
import { SEGUNDOS_POR_MINUTO } from '../common/tiempo';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import {
  ESQUEMA_ASIGNAR_DOMICILIARIO,
  ESQUEMA_ZONA_PEDIDO,
  ESQUEMA_EDITAR_PEDIDO,
} from './esquemas';
import type { EditarPedidoInput, PedidoAdminDto } from './pedidos-admin.tipos';

/** Vigencia del link firmado al comprobante, en segundos (10 min). */
const MINUTOS_VIGENCIA_COMPROBANTE = 10;
const VIGENCIA_COMPROBANTE_S =
  MINUTOS_VIGENCIA_COMPROBANTE * SEGUNDOS_POR_MINUTO;

@Controller('admin/pedidos')
@UseGuards(RolesGuard)
export class PedidosAdminController {
  constructor(
    private readonly pedidosAdmin: PedidosAdminService,
    private readonly comprobantes: PedidosComprobantesService,
    private readonly asignacion: AsignacionDomiciliarioService,
    private readonly zonas: ZonasDomicilioService,
  ) {}

  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<PedidoAdminDto[]> {
    return this.pedidosAdmin.listarPedidos();
  }

  @Patch(':id')
  @Roles('admin', 'empleado')
  editar(
    @Param('id', UuidPipe) id: string,
    // `items` son líneas anidadas: el service las valida una por una.
    @Body(new ValidarBodyPipe(ESQUEMA_EDITAR_PEDIDO)) body: EditarPedidoInput,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoAdminDto> {
    return this.pedidosAdmin.editarPedido(id, body, usuario.id);
  }

  // Idempotente: asignar al mismo domiciliario otra vez no repite el correo.
  @Put(':id/domiciliario')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'empleado')
  asignarDomiciliario(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ASIGNAR_DOMICILIARIO))
    body: { domiciliario_id: string | null },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoAdminDto> {
    return this.asignacion.asignar(id, body.domiciliario_id, usuario.id);
  }

  // La zona (barrios cercanos) con la que la caja junta domicilios.
  @Put(':id/zona')
  @HttpCode(HttpStatus.OK)
  @Roles('admin', 'empleado')
  asignarZona(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ZONA_PEDIDO))
    body: { zona_id: string | null },
  ): Promise<{ id: string; zona_id: string | null }> {
    return this.zonas.asignarAPedido(id, body.zona_id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  eliminar(
    @Param('id', UuidPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    return this.pedidosAdmin.eliminarPedido(id, usuario.id);
  }

  /** Link firmado al comprobante de transferencia que mandó el cliente. */
  @Get(':id/comprobante')
  @Roles('admin', 'empleado')
  async verComprobante(
    @Param('id', UuidPipe) id: string,
  ): Promise<{ url: string }> {
    const url = await this.comprobantes.urlComprobante(
      id,
      VIGENCIA_COMPROBANTE_S,
    );
    if (!url) {
      throw new NotFoundException('Este pedido no tiene comprobante.');
    }
    return { url };
  }

  @Get(':id/factura')
  @Roles('admin', 'empleado')
  async descargarFactura(
    @Param('id', UuidPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { buffer, nombreArchivo } =
      await this.pedidosAdmin.generarFacturaPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
    });
    return new StreamableFile(buffer);
  }
}
