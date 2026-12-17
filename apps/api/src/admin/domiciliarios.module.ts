import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { PushModule } from '../push/push.module';
import { AsignacionDomiciliarioService } from './asignacion-domiciliario.service';
import { AvisoDomicilioService } from './aviso-domicilio.service';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';

/**
 * Domiciliarios y su asignación a un domicilio. Va aparte de `AdminModule`
 * porque también lo usan los pedidos de la web y del bot para asignar solos
 * cuando hay un único domiciliario activo.
 */
@Module({
  imports: [MailModule, PushModule],
  providers: [
    CorreosDomiciliariosService,
    AsignacionDomiciliarioService,
    AvisoDomicilioService,
  ],
  exports: [CorreosDomiciliariosService, AsignacionDomiciliarioService],
})
export class DomiciliariosModule {}
