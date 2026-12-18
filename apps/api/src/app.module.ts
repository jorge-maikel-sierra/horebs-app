import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseModule } from './supabase/supabase.module';
import { HealthModule } from './health/health.module';
import { CatalogModule } from './catalog/catalog.module';
import { PedidosModule } from './pedidos/pedidos.module';
import { AdminModule } from './admin/admin.module';
import { BlogModule } from './blog/blog.module';
import { TurnosModule } from './turnos/turnos.module';
import { InformesModule } from './informes/informes.module';
import { InventarioModule } from './inventario/inventario.module';
import { MensajeriaModule } from './mensajeria/mensajeria.module';
import { ClientesModule } from './clientes/clientes.module';
import { NominaModule } from './nomina/nomina.module';
import { ResenasModule } from './resenas/resenas.module';
import { MarketingModule } from './marketing/marketing.module';
import { FinanzasModule } from './finanzas/finanzas.module';
import { GoogleAdsModule } from './google-ads/google-ads.module';
import { EventosWebModule } from './eventos-web/eventos-web.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Límite generoso por IP — pensado para frenar abuso/scraping, no
    // para restringir el uso normal del POS o el checkout.
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    // Una sola vez acá: importarlo también en otros módulos registra cada
    // @Cron dos veces y cada tick se ejecuta doble.
    ScheduleModule.forRoot(),
    SupabaseModule,
    HealthModule,
    CatalogModule,
    PedidosModule,
    AdminModule,
    BlogModule,
    TurnosModule,
    InformesModule,
    InventarioModule,
    MensajeriaModule,
    ClientesModule,
    NominaModule,
    ResenasModule,
    GoogleAdsModule,
    MarketingModule,
    FinanzasModule,
    EventosWebModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
