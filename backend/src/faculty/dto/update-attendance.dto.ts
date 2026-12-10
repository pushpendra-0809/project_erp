import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateAttendanceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  studentRollNumber!: string;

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
