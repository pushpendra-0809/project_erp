import { Body, Controller, Get, Post, Put, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Controller('admin')
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('audit-logs')
  getAuditLogs(@Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.adminService.getAuditLogs(Number.isNaN(parsed) ? 50 : parsed);
  }

  @Post('faculty-assignments')
  assignFaculty(
    @CurrentUser() user: SessionUser,
    @Body() dto: AssignFacultyDto,
    @Req() req: Request,
  ) {
    return this.adminService.assignFaculty(user.userId, dto, req.ip);
  }

  @Put('timetable')
  upsertTimetable(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpsertTimetableDto,
    @Req() req: Request,
  ) {
    return this.adminService.upsertTimetableSlot(user.userId, dto, req.ip);
  }
}
