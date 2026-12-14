import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { GetAuditLogsQueryDto } from './dto/get-audit-logs-query.dto';
import { ListFacultyAssignmentsQueryDto } from './dto/list-faculty-assignments-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Controller('admin')
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('audit-logs')
  getAuditLogs(@Query() query: GetAuditLogsQueryDto) {
    return this.adminService.getAuditLogs(
      query.limit ?? 50,
      query.action,
      query.resource,
      query.page ?? 1,
    );
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Get('faculty-assignments')
  listFacultyAssignments(@Query() query: ListFacultyAssignmentsQueryDto) {
    return this.adminService.listFacultyAssignments(query.section);
  }

  @Post('users')
  createUser(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateUserDto,
    @Req() req: Request,
  ) {
    return this.adminService.createUser(user.userId, dto, req.ip);
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: Request,
  ) {
    return this.adminService.updateUserStatus(user.userId, id, dto, req.ip);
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
