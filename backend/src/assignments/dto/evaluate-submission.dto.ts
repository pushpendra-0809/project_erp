import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class EvaluateSubmissionDto {
  // Accepted for UI payload compatibility; authoritative assignmentId comes from URL param.
  @IsOptional()
  @IsString()
  @MaxLength(64)
  assignmentId?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  studentRollNumber!: string;

  // Accepted for UI compatibility; ignored in favor of StudentProfile.fullName in DB.
  @IsOptional()
  @IsString()
  @MaxLength(120)
  studentName?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500)
  obtainedMarks!: number;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(2000)
  feedback?: string;

  @IsOptional()
  @IsBoolean()
  publishEvaluation?: boolean;
}
