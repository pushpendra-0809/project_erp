import { IsString, MaxLength, MinLength } from 'class-validator';

export class GetStudentsQueryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  section!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(32)
  subjectCode!: string;
}
