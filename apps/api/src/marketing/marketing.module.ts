import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClientesModule } from '../clientes/clientes.module';
import { MarketingAdminController } from './marketing-admin.controller';
import { MarketingDatosService } from './marketing-datos.service';
import { MarketingService } from './marketing.service';

@Module({
  imports: [AuthModule, ClientesModule],
  controllers: [MarketingAdminController],
  providers: [MarketingService, MarketingDatosService],
  exports: [MarketingDatosService],
})
export class MarketingModule {}
