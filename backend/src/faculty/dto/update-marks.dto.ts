import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateMarksDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  studentRollNumber!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  subjectCode!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  semester!: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  obtained!: number;

  // Retained as optional for backward client compatibility, but ignored on the server
  // in favor of the authoritative database assessment maximum.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  max?: number;
}
