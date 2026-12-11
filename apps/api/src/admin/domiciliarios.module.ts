import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { AsignacionDomiciliarioService } from './asignacion-domiciliario.service';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';

/**
 * Domiciliarios y su asignación a un domicilio. Va aparte de `AdminModule`
 * porque también lo usan los pedidos de la web y del bot para asignar solos
 * cuando hay un único domiciliario activo.
 */
@Module({
  imports: [MailModule],
  providers: [CorreosDomiciliariosService, AsignacionDomiciliarioService],
  exports: [CorreosDomiciliariosService, AsignacionDomiciliarioService],
})
export class DomiciliariosModule {}
