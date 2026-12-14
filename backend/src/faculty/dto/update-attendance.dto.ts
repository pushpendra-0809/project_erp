import { Transform } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateAttendanceDto {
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

  @IsInt()
  @Min(0)
  @Max(1000)
  total!: number;

  @IsInt()
  @Min(0)
  @Max(1000)
  present!: number;

  @IsInt()
  @Min(0)
  @Max(1000)
  absent!: number;
}
