import { ClassType } from '@prisma/client';
import { IsEnum, IsInt, IsString, Max, Min } from 'class-validator';

export class UpsertTimetableDto {
  @IsString()
  section!: string;

  @IsString()
  dayOfWeek!: string;

  @IsInt()
  @Min(1)
  @Max(8)
  periodNumber!: number;

  @IsString()
  timeRange!: string;

  @IsString()
  subjectCode!: string;

  @IsString()
  facultyName!: string;

  @IsString()
  room!: string;

  @IsEnum(ClassType)
  type!: ClassType;
}
