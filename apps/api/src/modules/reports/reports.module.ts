import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  controllers: [ReportsController, NotificationsController],
  providers: [ReportsService, NotificationsService],
  exports: [ReportsService, NotificationsService],
})
export class ReportsModule {}
