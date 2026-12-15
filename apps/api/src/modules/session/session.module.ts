import { Module } from '@nestjs/common';
import { SessionController } from './session.controller';
import { SessionService } from './session.service';
import { DeliveryService } from './delivery.service';

@Module({
  controllers: [SessionController],
  providers: [SessionService, DeliveryService],
  exports: [SessionService, DeliveryService],
})
export class SessionModule {}
