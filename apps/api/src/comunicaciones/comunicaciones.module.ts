import { Module } from '@nestjs/common';
import { SupabaseModule } from '../supabase/supabase.module';
import { ComunicacionesLogService } from './comunicaciones-log.service';

@Module({
  imports: [SupabaseModule],
  providers: [ComunicacionesLogService],
  exports: [ComunicacionesLogService],
})
export class ComunicacionesModule {}
