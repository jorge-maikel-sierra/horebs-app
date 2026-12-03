import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClavesPushService } from './claves-push.service';
import { PushController } from './push.controller';
import { PushService } from './push.service';

@Module({
  imports: [AuthModule],
  controllers: [PushController],
  providers: [PushService, ClavesPushService],
  exports: [PushService],
})
export class PushModule {}
