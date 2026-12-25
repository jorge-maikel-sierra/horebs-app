import { AnunciosAdminController } from './anuncios-admin.controller';
import { AnunciosAdminService } from './anuncios-admin.service';
import { AnunciosMetaService } from './anuncios-meta.service';
import { AudienciasAdminController } from './audiencias-admin.controller';
import { AudienciasMetaService } from './audiencias-meta.service';
import { ComentariosAdminController } from './comentarios-admin.controller';
import { RespuestasRapidasController } from './respuestas-rapidas.controller';
import { RespuestasRapidasService } from './respuestas-rapidas.service';
import { CampanasMensajeriaController } from './campanas-mensajeria.controller';
import { CampanasMensajeriaService } from './campanas-mensajeria.service';
import { CohortesAdminService } from './cohortes-admin.service';
import { Module } from '@nestjs/common';
import { AvisosCambioPedidoService } from './avisos-cambio-pedido.service';
import { EntregaWebService } from './entrega-web.service';
import { AvisosVentaService } from './avisos-venta.service';
import { ComboAdminController } from './combo-admin.controller';
import { ComboAdminService } from './combo-admin.service';
import { ConfiguracionAdminController } from './configuracion-admin.controller';
import { ConfiguracionAdminService } from './configuracion-admin.service';
import { CorreosDomiciliariosController } from './correos-domiciliarios.controller';
import { DomiciliariosModule } from './domiciliarios.module';
import { ZonasDomicilioController } from './zonas-domicilio.controller';
import { ZonasDomicilioService } from './zonas-domicilio.service';
import { ModulosController } from './modulos.controller';
import { MesasAdminController } from './mesas-admin.controller';
import { MesasAdminService } from './mesas-admin.service';
import { ProductosAdminController } from './productos-admin.controller';
import { ProductosAdminService } from './productos-admin.service';
import { ModulosService } from './modulos.service';
import { MensajeriaAdminController } from './mensajeria-admin.controller';
import { CocinaAdminController } from './cocina-admin.controller';
import { CocinaAdminService } from './cocina-admin.service';
import { HistorialPedidosController } from './historial-pedidos.controller';
import { HistorialPedidosService } from './historial-pedidos.service';
import { PedidosAdminController } from './pedidos-admin.controller';
import { PedidosAdminService } from './pedidos-admin.service';
import { SeguimientoAdminController } from './seguimiento-admin.controller';
import { EntregasChatController } from './entregas-chat.controller';
import { ComunicacionesModule } from '../comunicaciones/comunicaciones.module';
import { MensajesRecientesService } from './mensajes-recientes.service';
import { SeguimientoAdminService } from './seguimiento-admin.service';
import { UsuariosAdminController } from './usuarios-admin.controller';
import { UsuariosAdminService } from './usuarios-admin.service';
import { AuditoriaPermisosService } from './auditoria-permisos.service';
import { PermisosUsuariosService } from './permisos-usuarios.service';
import { RepartosController } from './repartos.controller';
import { RepartosService } from './repartos.service';
import { SalonController } from './salon.controller';
import { SalonService } from './salon.service';
import { VentasController } from './ventas.controller';
import { VentasService } from './ventas.service';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { InventarioModule } from '../inventario/inventario.module';
import { MensajeriaModule } from '../mensajeria/mensajeria.module';
import { FacturaModule } from '../facturas/factura.module';
import { ClientesModule } from '../clientes/clientes.module';
import { PedidosModule } from '../pedidos/pedidos.module';

import { ReactivacionAdminController } from './reactivacion-admin.controller';
@Module({
  imports: [
    ComunicacionesModule,
    AuthModule,
    MailModule,
    InventarioModule,
    MensajeriaModule,
    FacturaModule,
    ClientesModule,
    PedidosModule,
    DomiciliariosModule,
  ],
  controllers: [
    VentasController,
    SalonController,
    RepartosController,
    ReactivacionAdminController,
    PedidosAdminController,
    CocinaAdminController,
    UsuariosAdminController,
    ComboAdminController,
    ConfiguracionAdminController,
    CorreosDomiciliariosController,
    ZonasDomicilioController,
    ModulosController,
    ProductosAdminController,
    MesasAdminController,
    SeguimientoAdminController,
    EntregasChatController,
    MensajeriaAdminController,
    AnunciosAdminController,
    AudienciasAdminController,
    CampanasMensajeriaController,
    ComentariosAdminController,
    RespuestasRapidasController,
    HistorialPedidosController,
  ],
  providers: [
    ZonasDomicilioService,
    VentasService,
    SalonService,
    RepartosService,
    PedidosAdminService,
    CocinaAdminService,
    HistorialPedidosService,
    AvisosCambioPedidoService,
    EntregaWebService,
    AvisosVentaService,
    UsuariosAdminService,
    AuditoriaPermisosService,
    PermisosUsuariosService,
    ComboAdminService,
    ConfiguracionAdminService,
    SeguimientoAdminService,
    MensajesRecientesService,
    ModulosService,
    ProductosAdminService,
    MesasAdminService,
    AnunciosAdminService,
    AnunciosMetaService,
    CohortesAdminService,
    AudienciasMetaService,
    CampanasMensajeriaService,
    RespuestasRapidasService,
  ],
})
export class AdminModule {}
