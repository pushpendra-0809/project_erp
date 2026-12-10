import { IsString } from 'class-validator';

export class AssignFacultyDto {
  @IsString()
  employeeCode!: string;

  @IsString()
  subjectCode!: string;

  @IsString()
  section!: string;
}
