import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Request, Response } from 'express';
import { memoryStorage } from 'multer';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import {
  MAX_ASSIGNMENT_FILE_BYTES,
  UploadedBinaryFile,
} from './assignment-file-validator';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { EvaluateSubmissionDto } from './dto/evaluate-submission.dto';
import { PublishEvaluationsDto } from './dto/publish-evaluations.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

const assignmentMulterOptions = {
  storage: memoryStorage(),
  limits: {
    fileSize: MAX_ASSIGNMENT_FILE_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024,
  },
};

function parseValidatedBody<T extends object>(
  cls: new () => T,
  rawBody: Record<string, unknown>,
): T {
  let candidate: unknown = rawBody;
  if (rawBody && typeof rawBody.payload === 'string') {
    try {
      candidate = JSON.parse(rawBody.payload);
    } catch {
      throw new BadRequestException('Invalid JSON in assignment payload');
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new BadRequestException('Assignment payload must be an object');
  }

  const instance = plainToInstance(cls, candidate);
  const errors = validateSync(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    const messages = errors.flatMap((err) =>
      err.constraints ? Object.values(err.constraints) : [`Invalid ${err.property}`],
    );
    throw new BadRequestException(messages);
  }
  return instance;
}

@Controller('faculty/assignments')
@Roles(Role.FACULTY)
export class FacultyAssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  getFacultyAssignments(@CurrentUser() user: SessionUser) {
    return this.assignmentsService.getFacultyAssignments(user.userId);
  }

  @Post()
  @UseInterceptors(FileInterceptor('attachment', assignmentMulterOptions))
  createAssignment(
    @CurrentUser() user: SessionUser,
    @Req() req: Request,
    @UploadedFile() file?: UploadedBinaryFile,
  ) {
    const dto = parseValidatedBody(
      CreateAssignmentDto,
      (req.body ?? {}) as Record<string, unknown>,
    );
    return this.assignmentsService.createAssignment(
      user.userId,
      dto,
      file,
      req.ip,
    );
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('attachment', assignmentMulterOptions))
  updateAssignment(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
    @UploadedFile() file?: UploadedBinaryFile,
  ) {
    const dto = parseValidatedBody(
      UpdateAssignmentDto,
      (req.body ?? {}) as Record<string, unknown>,
    );
    return this.assignmentsService.updateAssignment(
      user.userId,
      id,
      dto,
      file,
      req.ip,
    );
  }

  @Delete(':id')
  deleteAssignment(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.assignmentsService.deleteAssignment(user.userId, id, req.ip);
  }

  @Post(':id/evaluate')
  @HttpCode(HttpStatus.OK)
  evaluateSubmission(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: EvaluateSubmissionDto,
    @Req() req: Request,
  ) {
    return this.assignmentsService.evaluateSubmission(
      user.userId,
      id,
      dto,
      req.ip,
    );
  }

  @Patch(':id/publish-evaluations')
  publishEvaluations(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() dto: PublishEvaluationsDto,
    @Req() req: Request,
  ) {
    return this.assignmentsService.publishEvaluations(
      user.userId,
      id,
      dto.publish,
      req.ip,
    );
  }
}

@Controller('student/assignments')
@Roles(Role.STUDENT)
export class StudentAssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  getStudentAssignments(@CurrentUser() user: SessionUser) {
    return this.assignmentsService.getStudentAssignments(user.userId);
  }

  @Post(':id/submit')
  @UseInterceptors(FileInterceptor('file', assignmentMulterOptions))
  submitAssignment(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
    @UploadedFile() file?: UploadedBinaryFile,
  ) {
    return this.assignmentsService.submitStudentAssignment(
      user.userId,
      id,
      file,
      req.ip,
    );
  }
}

@Controller('assignments/files')
@Roles(Role.STUDENT, Role.FACULTY)
export class AssignmentFilesController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get(':fileId')
  async downloadFile(
    @CurrentUser() user: SessionUser,
    @Param('fileId') fileId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const fileInfo = await this.assignmentsService.authorizeAndGetDownload(
      user.userId,
      user.role,
      fileId,
      req.ip,
    );

    res.setHeader('Content-Type', fileInfo.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileInfo.fileName}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    res.setHeader('Content-Length', String(fileInfo.sizeBytes));

    return new StreamableFile(fileInfo.stream);
  }
}
