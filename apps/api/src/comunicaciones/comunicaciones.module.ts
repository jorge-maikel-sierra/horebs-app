import { Module } from '@nestjs/common';
import { SupabaseModule } from '../supabase/supabase.module';
import { ComunicacionesLogService } from './comunicaciones-log.service';
import { EntregasChatService } from './entregas-chat.service';

@Module({
  imports: [SupabaseModule],
  providers: [ComunicacionesLogService, EntregasChatService],
  exports: [ComunicacionesLogService, EntregasChatService],
})
export class ComunicacionesModule {}
