import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { ClientesModule } from '../clientes/clientes.module';
import { BoldModule } from '../bold/bold.module';
import { MailModule } from '../mail/mail.module';
import { ComunicacionesModule } from '../comunicaciones/comunicaciones.module';
import { PushModule } from '../push/push.module';
import { EfectosEntranteService } from './efectos-entrante.service';
import { PedidosModule } from '../pedidos/pedidos.module';
import { BoldWebhookController } from './bold-webhook.controller';
import { OrigenConversacionService } from './origen-conversacion.service';
import { RegistroEntranteService } from './registro-entrante.service';
import { LimpiezaMensajeriaService } from './limpieza-mensajeria.service';
import { ArchivosChatService } from './archivos-chat.service';
import { ComentariosService } from './comentarios.service';
import { ComentariosInstagramService } from './comentarios-instagram.service';
import { ConfirmacionPedidoService } from './confirmacion-pedido.service';
import { PagoBoldService } from './pago-bold.service';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';
import { MetaGraphService } from './meta-graph.service';
import { DespachoHerramientasService } from './despacho-herramientas.service';
import { EnvioHerramientasService } from './envio-herramientas.service';
import { GeminiService } from './gemini.service';
import { ResumenPedidoBotService } from './resumen-pedido-bot.service';
import { GeminiClienteService } from './gemini-cliente.service';
import { HerramientasBotService } from './herramientas-bot.service';
import { DerivacionBotService } from './derivacion-bot.service';
import { CalculoPedidoBotService } from './calculo-pedido-bot.service';
import { ConversacionesService } from './conversaciones.service';
import { ConversionesCajaService } from './conversiones-caja.service';
import { ConversionesMetaService } from './conversiones-meta.service';
import { ConversionesSocialService } from './conversiones-social.service';
import { ConversionesWebService } from './conversiones-web.service';
import { SeguimientoService } from './seguimiento.service';
import { AvisoEquipoService } from './aviso-equipo.service';
import { CheckoutWhatsappService } from './checkout-whatsapp.service';
import { CheckoutEnviosService } from './checkout-envios.service';
import { CheckoutHistorialService } from './checkout-historial.service';
import { CheckoutPedidoService } from './checkout-pedido.service';
import { CheckoutPreguntasService } from './checkout-preguntas.service';
import { AvisosPedidoService } from './avisos-pedido.service';
import { AvisoVentaCajaService } from './aviso-venta-caja.service';
import { RecomprasService } from './recompras.service';
import { RecompraHabitualMessengerService } from './recompra-habitual-messenger.service';
import { SuscripcionesMessengerService } from './suscripciones-messenger.service';
import { TrasPedidoService } from './tras-pedido.service';
import { ComprobantesService } from './comprobantes.service';
import { MediaEntranteService } from './media-entrante.service';
import { RespuestaBotService } from './respuesta-bot.service';
import { AtencionDeterministaService } from './atencion-determinista.service';
import { PedidoSocialService } from './pedido-social.service';
import { PasoAEquipoService } from './paso-a-equipo.service';
import { PedidoAbiertoService } from './pedido-abierto.service';
import { RespuestaFijaWhatsappService } from './respuesta-fija-whatsapp.service';
import { RespuestaSocialService } from './respuesta-social.service';
import { MasPedidasService } from './mas-pedidas.service';
import { VitrinaSocialService } from './vitrina-social.service';
import { InteresProductoService } from './interes-producto.service';
import { ReavisoDerivacionService } from './reaviso-derivacion.service';
import { AvisoMedioPedidoService } from './aviso-medio-pedido.service';
import { RetornoAlBotService } from './retorno-al-bot.service';
import { ToqueInteresService } from './toque-interes.service';
import { PlantillasWhatsappService } from './plantillas-whatsapp.service';
import { ReactivacionDatosService } from './reactivacion-datos.service';
import { ReactivacionService } from './reactivacion.service';
import { PreferenciasContactoService } from './preferencias-contacto.service';

@Module({
  imports: [
    ComunicacionesModule,
    BoldModule,
    CatalogModule,
    ClientesModule,
    MailModule,
    PedidosModule,
    PushModule,
  ],
  controllers: [WebhooksController, BoldWebhookController],
  providers: [
    WebhooksService,
    MetaGraphService,
    GeminiService,
    DespachoHerramientasService,
    EnvioHerramientasService,
    ResumenPedidoBotService,
    GeminiClienteService,
    HerramientasBotService,
    DerivacionBotService,
    CalculoPedidoBotService,
    ConversacionesService,
    ConversionesCajaService,
    ConversionesMetaService,
    ConversionesSocialService,
    ConversionesWebService,
    SeguimientoService,
    AvisoEquipoService,
    CheckoutWhatsappService,
    CheckoutEnviosService,
    CheckoutHistorialService,
    CheckoutPedidoService,
    CheckoutPreguntasService,
    AvisosPedidoService,
    AvisoVentaCajaService,
    RecomprasService,
    RecompraHabitualMessengerService,
    SuscripcionesMessengerService,
    TrasPedidoService,
    ComprobantesService,
    MediaEntranteService,
    RespuestaBotService,
    AtencionDeterministaService,
    PedidoSocialService,
    RespuestaSocialService,
    RespuestaFijaWhatsappService,
    PasoAEquipoService,
    PedidoAbiertoService,
    MasPedidasService,
    VitrinaSocialService,
    InteresProductoService,
    ToqueInteresService,
    ReavisoDerivacionService,
    AvisoMedioPedidoService,
    RetornoAlBotService,
    PagoBoldService,
    ConfirmacionPedidoService,
    OrigenConversacionService,
    RegistroEntranteService,
    LimpiezaMensajeriaService,
    ComentariosService,
    PlantillasWhatsappService,
    ReactivacionService,
    ReactivacionDatosService,
    PreferenciasContactoService,
    ComentariosInstagramService,
    ArchivosChatService,
    EfectosEntranteService,
  ],
  exports: [
    ArchivosChatService,
    ComentariosInstagramService,
    AvisoEquipoService,
    AvisosPedidoService,
    AvisoVentaCajaService,
    ConversacionesService,
    ConversionesCajaService,
    ConversionesMetaService,
    ConversionesSocialService,
    ConversionesWebService,
    EnvioHerramientasService,
    MetaGraphService,
    OrigenConversacionService,
    ReactivacionService,
  ],
})
export class MensajeriaModule {}
