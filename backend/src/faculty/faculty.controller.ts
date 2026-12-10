import { Body, Controller, Get, Patch, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { GetStudentsQueryDto } from './dto/get-students-query.dto';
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

  @Patch('marks')
  updateMarks(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpdateMarksDto,
    @Req() req: Request,
  ) {
    return this.facultyService.updateMarks(user.userId, dto, req.ip);
  }
}
