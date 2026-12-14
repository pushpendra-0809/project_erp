import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import {
  CreateCalendarEventDto,
  ListCalendarEventsQueryDto,
  UpdateCalendarEventDto,
} from './dto/calendar-event.dto';
import { CreateUserDto } from './dto/create-user.dto';
<<<<<<< HEAD
import { GetAuditLogsQueryDto } from './dto/get-audit-logs-query.dto';
import { ListFacultyAssignmentsQueryDto } from './dto/list-faculty-assignments-query.dto';
=======
import { ListAttendanceQueryDto } from './dto/list-attendance-query.dto';
import { ListFacultyQueryDto } from './dto/list-faculty-query.dto';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Controller('admin')
@Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.DEPARTMENT_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  getDashboard(@CurrentUser() user: SessionUser) {
    return this.adminService.getDashboard(user);
  }

  @Get('students')
  listStudents(
    @CurrentUser() user: SessionUser,
    @Query() query: ListStudentsQueryDto,
  ) {
    return this.adminService.listStudents(query, user);
  }

  @Get('faculty')
  listFaculty(
    @CurrentUser() user: SessionUser,
    @Query() query: ListFacultyQueryDto,
  ) {
    return this.adminService.listFaculty(query, user);
  }

  @Get('attendance')
  listAttendance(
    @CurrentUser() user: SessionUser,
    @Query() query: ListAttendanceQueryDto,
  ) {
    return this.adminService.listAttendanceOverview(query, user);
  }

  @Get('calendar/events')
  listCalendarEvents(
    @CurrentUser() user: SessionUser,
    @Query() query: ListCalendarEventsQueryDto,
  ) {
    return this.adminService.listCalendarEvents(query, user);
  }

  @Post('calendar/events')
  createCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateCalendarEventDto,
    @Req() req: Request,
  ) {
    return this.adminService.createCalendarEvent(user, dto, req.ip);
  }

  @Patch('calendar/events/:id')
  updateCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateCalendarEventDto,
    @Req() req: Request,
  ) {
    return this.adminService.updateCalendarEvent(user, id, dto, req.ip);
  }

  @Delete('calendar/events/:id')
  deleteCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.adminService.deleteCalendarEvent(user, id, req.ip);
  }

  @Get('audit-logs')
<<<<<<< HEAD
  getAuditLogs(@Query() query: GetAuditLogsQueryDto) {
=======
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  getAuditLogs(
    @Query('limit') limit?: string,
    @Query('action') action?: string,
    @Query('resource') resource?: string,
  ) {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
    return this.adminService.getAuditLogs(
      query.limit ?? 50,
      query.action,
      query.resource,
      query.page ?? 1,
    );
  }

  @Get('users')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Get('faculty-assignments')
<<<<<<< HEAD
  listFacultyAssignments(@Query() query: ListFacultyAssignmentsQueryDto) {
    return this.adminService.listFacultyAssignments(query.section);
=======
  listFacultyAssignments(
    @CurrentUser() user: SessionUser,
    @Query('section') section?: string,
  ) {
    return this.adminService.listFacultyAssignments(section, user);
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
  }

  @Post('users')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createUser(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateUserDto,
    @Req() req: Request,
  ) {
    return this.adminService.createUser(user, dto, req.ip);
  }

  @Patch('users/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateUserStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: Request,
  ) {
    return this.adminService.updateUserStatus(user, id, dto, req.ip);
  }

  @Post('faculty-assignments')
  assignFaculty(
    @CurrentUser() user: SessionUser,
    @Body() dto: AssignFacultyDto,
    @Req() req: Request,
  ) {
    return this.adminService.assignFaculty(user, dto, req.ip);
  }

  @Put('timetable')
  upsertTimetable(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpsertTimetableDto,
    @Req() req: Request,
  ) {
    return this.adminService.upsertTimetableSlot(user, dto, req.ip);
  }
}
