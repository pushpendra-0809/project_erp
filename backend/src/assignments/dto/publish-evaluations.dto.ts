import { IsBoolean } from 'class-validator';

export class PublishEvaluationsDto {
  @IsBoolean()
  publish!: boolean;
}
