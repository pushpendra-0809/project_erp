import { Body, Controller, Get, Patch, Post, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { GetAttendanceSessionsQueryDto } from './dto/get-attendance-sessions-query.dto';
import { GetStudentsQueryDto } from './dto/get-students-query.dto';
import { SaveSessionAttendanceDto } from './dto/save-session-attendance.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { UpdateMarksDto } from './dto/update-marks.dto';
import { FacultyService } from './faculty.service';

@Controller('faculty')
@Roles(Role.FACULTY)
export class FacultyController {
  constructor(private readonly facultyService: FacultyService) {}

  @Get('me')
  getProfile(@CurrentUser() user: SessionUser) {
    return this.facultyService.getFacultyDashboard(user.userId);
  }

  @Get('timetable')
  getTimetable(@CurrentUser() user: SessionUser) {
    return this.facultyService.getFacultyTimetable(user.userId);
  }

  @Get('calendar')
  getCalendar() {
    return this.facultyService.getCalendarEvents();
  }

  @Get('students')
  getAssignedStudents(
    @CurrentUser() user: SessionUser,
    @Query() query: GetStudentsQueryDto,
  ) {
    return this.facultyService.getAssignedStudents(
      user.userId,
      query.section,
      query.subjectCode,
    );
  }

  @Patch('attendance')
  updateAttendance(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpdateAttendanceDto,
    @Req() req: Request,
  ) {
    return this.facultyService.updateAttendance(user.userId, dto, req.ip);
  }

  @Get('attendance/sessions')
  getAttendanceSessions(
    @CurrentUser() user: SessionUser,
    @Query() query: GetAttendanceSessionsQueryDto,
  ) {
    return this.facultyService.getAttendanceSessions(user.userId, query);
  }

  @Post('attendance/session')
  saveSessionAttendance(
    @CurrentUser() user: SessionUser,
    @Body() dto: SaveSessionAttendanceDto,
    @Req() req: Request,
  ) {
    return this.facultyService.saveSessionAttendance(user.userId, dto, req.ip);
  }

  @Patch('marks')
  updateMarks(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpdateMarksDto,
    @Req() req: Request,
  ) {
    return this.facultyService.updateMarks(user.userId, dto, req.ip);
  }
}
