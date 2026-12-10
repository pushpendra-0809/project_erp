import { Controller, Get } from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { StudentService } from './student.service';

@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Roles(Role.STUDENT)
  @Get('dashboard')
  async getDashboard(@CurrentUser() user: SessionUser) {
    // Identity is derived strictly from the authenticated Redis session (no IDOR).
    return this.studentService.getDashboardForUser(user.userId);
  }

  @Roles(Role.STUDENT)
  @Get('profile')
  async getProfile(@CurrentUser() user: SessionUser) {
    return this.studentService.getProfileForUser(user.userId);
  }

  @Roles(Role.STUDENT)
  @Get('calendar')
  async getCalendar() {
    return this.studentService.getCalendarEvents();
  }
}
