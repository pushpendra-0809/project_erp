import { Module } from '@nestjs/common';
import { AssignmentStorageService } from './assignment-storage.service';
import {
  AssignmentFilesController,
  FacultyAssignmentsController,
  StudentAssignmentsController,
} from './assignments.controller';
import { AssignmentsService } from './assignments.service';

@Module({
  controllers: [
    FacultyAssignmentsController,
    StudentAssignmentsController,
    AssignmentFilesController,
  ],
  providers: [AssignmentsService, AssignmentStorageService],
  exports: [AssignmentsService, AssignmentStorageService],
})
export class AssignmentsModule {}
