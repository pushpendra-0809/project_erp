import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateMarksDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  studentRollNumber!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(32)
  subjectCode!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(32)
  semester!: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  obtained!: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  max!: number;
}
