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
import { AdminOperationsService } from './admin-operations.service';
import { AdminService } from './admin.service';
import {
  CorrectAttendanceDto,
  CreateAcademicClassDto,
  CreateAcademicSessionDto,
  CreateBranchDto,
  CreateClassGroupDto,
  CreateDepartmentDto,
  CreateSubjectDto,
  CreateTimetableSlotDto,
  PublishTimetableDto,
  SetActiveStatusDto,
  TransferStudentDto,
  UpdateAcademicClassDto,
  UpdateAcademicSessionDto,
  UpdateBranchDto,
  UpdateCalendarStatusDto,
  UpdateClassGroupDto,
  UpdateDepartmentDto,
  UpdateFacultyAllocationDto,
  UpdateFacultyDto,
  UpdateStudentDto,
  UpdateSubjectDto,
  UpdateTimetableSlotStatusDto,
} from './dto/admin-modules.dto';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import {
  CreateCalendarEventDto,
  ListCalendarEventsQueryDto,
  UpdateCalendarEventDto,
} from './dto/calendar-event.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { GetAuditLogsQueryDto } from './dto/get-audit-logs-query.dto';
import { ListAttendanceQueryDto } from './dto/list-attendance-query.dto';
import { ListFacultyAssignmentsQueryDto } from './dto/list-faculty-assignments-query.dto';
import { ListFacultyQueryDto } from './dto/list-faculty-query.dto';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Controller('admin')
@Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.DEPARTMENT_ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminOps: AdminOperationsService,
  ) {}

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
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateCalendarEventDto,
    @Req() req: Request,
  ) {
    return this.adminService.createCalendarEvent(user, dto, req.ip);
  }

  @Patch('calendar/events/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateCalendarEventDto,
    @Req() req: Request,
  ) {
    return this.adminService.updateCalendarEvent(user, id, dto, req.ip);
  }

  @Patch('calendar/events/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setCalendarEventStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateCalendarStatusDto,
    @Req() req: Request,
  ) {
    return this.adminService.setCalendarEventStatus(
      user,
      id,
      dto.status,
      req.ip,
    );
  }

  @Delete('calendar/events/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  deleteCalendarEvent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.adminService.deleteCalendarEvent(user, id, req.ip);
  }

  @Get('audit-logs')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  getAuditLogs(@Query() query: GetAuditLogsQueryDto) {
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
  listFacultyAssignments(
    @CurrentUser() user: SessionUser,
    @Query() query: ListFacultyAssignmentsQueryDto,
  ) {
    return this.adminService.listFacultyAssignments(query.section, user);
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
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  upsertTimetable(
    @CurrentUser() user: SessionUser,
    @Body() dto: UpsertTimetableDto,
    @Req() req: Request,
  ) {
    return this.adminOps.upsertLegacyTimetableSlot(user, dto, req.ip);
  }

  // --- DEPARTMENTS & BRANCHES ---

  @Get('departments')
  listDepartments(@CurrentUser() user: SessionUser) {
    return this.adminOps.listDepartments(user);
  }

  @Post('departments')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createDepartment(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateDepartmentDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createDepartment(user, dto, req.ip);
  }

  @Patch('departments/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateDepartment(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateDepartment(user, id, dto, req.ip);
  }

  @Patch('departments/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setDepartmentStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setDepartmentStatus(user, id, dto, req.ip);
  }

  @Get('branches')
  listBranches(
    @CurrentUser() user: SessionUser,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.adminOps.listBranches(user, departmentId);
  }

  @Post('branches')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createBranch(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateBranchDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createBranch(user, dto, req.ip);
  }

  @Patch('branches/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateBranch(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateBranchDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateBranch(user, id, dto, req.ip);
  }

  @Patch('branches/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setBranchStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setBranchStatus(user, id, dto, req.ip);
  }

  // --- ACADEMIC SESSIONS, CLASSES & GROUPS ---

  @Get('academic-sessions')
  listAcademicSessions() {
    return this.adminOps.listAcademicSessions();
  }

  @Post('academic-sessions')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createAcademicSession(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateAcademicSessionDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createAcademicSession(user, dto, req.ip);
  }

  @Patch('academic-sessions/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateAcademicSession(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateAcademicSessionDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateAcademicSession(user, id, dto, req.ip);
  }

  @Patch('academic-sessions/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setAcademicSessionStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setAcademicSessionStatus(user, id, dto, req.ip);
  }

  @Get('classes')
  listClasses(
    @CurrentUser() user: SessionUser,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.adminOps.listClasses(user, sessionId);
  }

  @Post('classes')
  createClass(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateAcademicClassDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createClass(user, dto, req.ip);
  }

  @Patch('classes/:id')
  updateClass(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateAcademicClassDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateClass(user, id, dto, req.ip);
  }

  @Patch('classes/:id/status')
  setClassStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setClassStatus(user, id, dto, req.ip);
  }

  @Get('groups')
  listGroups(
    @CurrentUser() user: SessionUser,
    @Query('classId') classId?: string,
  ) {
    return this.adminOps.listGroups(user, classId);
  }

  @Post('groups')
  createGroup(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateClassGroupDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createGroup(user, dto, req.ip);
  }

  @Patch('groups/:id')
  updateGroup(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateClassGroupDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateGroup(user, id, dto, req.ip);
  }

  @Patch('groups/:id/status')
  setGroupStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setGroupStatus(user, id, dto, req.ip);
  }

  // --- SUBJECTS ---

  @Get('subjects')
  listSubjects(@CurrentUser() user: SessionUser) {
    return this.adminOps.listSubjects(user);
  }

  @Post('subjects')
  createSubject(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateSubjectDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createSubject(user, dto, req.ip);
  }

  @Patch('subjects/:id')
  updateSubject(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateSubjectDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateSubject(user, id, dto, req.ip);
  }

  @Patch('subjects/:id/status')
  setSubjectStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setSubjectStatus(user, id, dto, req.ip);
  }

  // --- FACULTY & STUDENT MUTATIONS ---

  @Get('faculty/:id')
  getFacultyById(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.adminOps.getFacultyById(user, id);
  }

  @Patch('faculty/:id')
  updateFaculty(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateFacultyDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateFaculty(user, id, dto, req.ip);
  }

  @Patch('faculty/:id/status')
  setFacultyStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setFacultyStatus(user, id, dto, req.ip);
  }

  @Get('students/:id')
  getStudentById(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.adminOps.getStudentById(user, id);
  }

  @Patch('students/:id')
  updateStudent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateStudent(user, id, dto, req.ip);
  }

  @Patch('students/:id/status')
  setStudentStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setStudentStatus(user, id, dto, req.ip);
  }

  @Post('students/:id/transfer')
  transferStudent(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: TransferStudentDto,
    @Req() req: Request,
  ) {
    return this.adminOps.transferStudent(user, id, dto, req.ip);
  }

  // --- ALLOCATIONS ---

  @Patch('allocations/:id')
  updateFacultyAllocation(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateFacultyAllocationDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateFacultyAllocation(user, id, dto, req.ip);
  }

  @Patch('allocations/:id/status')
  setFacultyAllocationStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: SetActiveStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.updateFacultyAllocation(
      user,
      id,
      { isActive: dto.isActive },
      req.ip,
    );
  }

  @Delete('allocations/:id')
  deleteFacultyAllocation(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.adminOps.deleteFacultyAllocation(user, id, req.ip);
  }

  // --- CENTRAL TIMETABLE ---

  @Get('timetable/slots')
  listTimetableSlots(
    @CurrentUser() user: SessionUser,
    @Query('section') section?: string,
    @Query('dayOfWeek') dayOfWeek?: string,
    @Query('status') status?: string,
  ) {
    return this.adminOps.listTimetableSlots(user, { section, dayOfWeek, status });
  }

  @Post('timetable/slots')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createTimetableSlot(
    @CurrentUser() user: SessionUser,
    @Body() dto: CreateTimetableSlotDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createOrUpdateTimetableSlot(
      user,
      dto,
      undefined,
      req.ip,
    );
  }

  @Patch('timetable/slots/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  updateTimetableSlot(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: CreateTimetableSlotDto,
    @Req() req: Request,
  ) {
    return this.adminOps.createOrUpdateTimetableSlot(user, dto, id, req.ip);
  }

  @Patch('timetable/slots/:id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setTimetableSlotStatus(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateTimetableSlotStatusDto,
    @Req() req: Request,
  ) {
    return this.adminOps.setTimetableSlotStatus(user, id, dto, req.ip);
  }

  @Post('timetable/publish')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  publishTimetable(
    @CurrentUser() user: SessionUser,
    @Body() dto: PublishTimetableDto,
    @Req() req: Request,
  ) {
    return this.adminOps.publishTimetable(user, dto, req.ip);
  }

  @Get('timetable/versions')
  listTimetableVersions() {
    return this.adminOps.listTimetableVersions();
  }

  // --- ATTENDANCE CORRECTIONS ---

  @Post('attendance/:id/correct')
  correctAttendance(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: CorrectAttendanceDto,
    @Req() req: Request,
  ) {
    return this.adminOps.correctAttendance(user, id, dto, req.ip);
  }

  @Get('attendance/corrections')
  listAttendanceCorrections(@CurrentUser() user: SessionUser) {
    return this.adminOps.listAttendanceCorrections(user);
  }

  // --- REPORTS ---

  @Get('reports/summary')
  getReportsSummary(@CurrentUser() user: SessionUser) {
    return this.adminOps.getReportsSummary(user);
  }

  @Get('reports/data')
  getReportsData(@CurrentUser() user: SessionUser) {
    return this.adminOps.getReportsSummary(user);
  }
}
