import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class SetActiveStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class CreateDepartmentDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class CreateBranchDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  departmentId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  durationYears?: number;
}

export class UpdateBranchDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  durationYears?: number;
}

export class CreateAcademicSessionDto {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  startYear!: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  endYear!: number;

  @IsIn(['ODD', 'EVEN', 'FULL_YEAR'])
  term!: 'ODD' | 'EVEN' | 'FULL_YEAR';

  @Transform(trim)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @Transform(trim)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate!: string;
}

export class UpdateAcademicSessionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  startYear?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  endYear?: number;

  @IsOptional()
  @IsIn(['ODD', 'EVEN', 'FULL_YEAR'])
  term?: 'ODD' | 'EVEN' | 'FULL_YEAR';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;
}

export class CreateAcademicClassDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  sessionId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  departmentCode!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  branchCode!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  academicYear!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  semester!: number;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  sectionCode!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  displayName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  coordinatorFacultyId?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  room?: string;
}

export class UpdateAcademicClassDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  academicYear?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  semester?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  displayName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  coordinatorFacultyId?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  room?: string;
}

export class CreateClassGroupDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  classId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;
}

export class UpdateClassGroupDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;
}

export class CreateSubjectDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  departmentCode!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  branchCode?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  semester!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  credits!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  maxMarks!: number;

  @IsIn(['THEORY', 'LAB', 'ELECTIVE', 'WORKSHOP'])
  subjectType!: 'THEORY' | 'LAB' | 'ELECTIVE' | 'WORKSHOP';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  offeredSections?: string[];
}

export class UpdateSubjectDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  branchCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  semester?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  credits?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  maxMarks?: number;

  @IsOptional()
  @IsIn(['THEORY', 'LAB', 'ELECTIVE', 'WORKSHOP'])
  subjectType?: 'THEORY' | 'LAB' | 'ELECTIVE' | 'WORKSHOP';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  offeredSections?: string[];
}

export class UpdateFacultyDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  department?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  designation?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  qualification?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  officeRoom?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  joiningDate?: string;

  @IsOptional()
  @IsIn(['FULL_TIME', 'VISITING', 'ADJUNCT'])
  employmentType?: string;
}

export class UpdateStudentDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  section?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  labGroup?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  electiveCode?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  semester?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  session?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  classroom?: string;
}

export class TransferStudentDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  toSection!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  toGroup?: string;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class UpdateFacultyAllocationDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  section?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  groupName?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateTimetableSlotDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  section!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  groupName?: string;

  @IsIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
  dayOfWeek!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  periodNumber!: number;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  timeRange!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  subjectCode!: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  facultyName!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  room!: string;

  @IsOptional()
  @IsIn(['THEORY', 'LAB', 'WORKSHOP', 'ELECTIVE'])
  type?: 'THEORY' | 'LAB' | 'WORKSHOP' | 'ELECTIVE';

  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED'])
  status?: 'DRAFT' | 'PUBLISHED';
}

export class UpdateTimetableSlotStatusDto {
  @IsIn(['DRAFT', 'PUBLISHED'])
  status!: 'DRAFT' | 'PUBLISHED';
}

export class PublishTimetableDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  label?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  section?: string;
}

export class CorrectAttendanceDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  present!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  absent!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  exempt?: number;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class UpdateCalendarStatusDto {
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status!: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}
