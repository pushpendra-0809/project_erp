import { Module } from '@nestjs/common';
import { AdminOperationsService } from './admin-operations.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminOperationsService],
})
export class AdminModule {}
