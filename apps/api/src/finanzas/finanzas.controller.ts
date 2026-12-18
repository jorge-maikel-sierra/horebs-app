import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { FechaPipe } from '../common/pipes/fecha.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ESQUEMA_GASTOS_FIJOS } from './esquemas';
import { FinanzasService } from './finanzas.service';
import type { GastoFijo, ResultadoTotalDto } from './finanzas.tipos';

@Controller('admin/finanzas')
@UseGuards(RolesGuard)
export class FinanzasController {
  constructor(private readonly finanzas: FinanzasService) {}

  /** `?desde=&hasta=` (AAAA-MM-DD); por defecto, el mes en curso. */
  @Get('resultado')
  @Roles('admin')
  resultado(
    @Query('desde', new FechaPipe('desde')) desde?: string,
    @Query('hasta', new FechaPipe('hasta')) hasta?: string,
  ): Promise<ResultadoTotalDto> {
    return this.finanzas.resultado(desde, hasta);
  }

  @Get('gastos-fijos')
  @Roles('admin')
  gastosFijos(): Promise<GastoFijo[]> {
    return this.finanzas.obtenerGastosFijos();
  }

  // `gastos` es un arreglo anidado: el service valida cada línea.
  @Put('gastos-fijos')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  guardar(
    @Body(new ValidarBodyPipe(ESQUEMA_GASTOS_FIJOS)) body: { gastos: unknown },
  ): Promise<GastoFijo[]> {
    return this.finanzas.guardarGastosFijos(body.gastos);
  }
}
