import { Type } from 'class-transformer';
import {
  IsDateString,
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

export const CALENDAR_CATEGORIES = [
  'ACADEMIC',
  'EXAM',
  'HOLIDAY',
  'EVENT',
  'ADMINISTRATIVE',
] as const;

export class ListCalendarEventsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsIn(CALENDAR_CATEGORIES)
  category?: (typeof CALENDAR_CATEGORIES)[number];

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  department?: string;
}

export class CreateCalendarEventDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(CALENDAR_CATEGORIES)
  category?: (typeof CALENDAR_CATEGORIES)[number];

  @IsDateString()
  eventDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9_-]{2,32}$/, {
    message:
      'departmentScope must be 2-32 alphanumeric, underscore, or hyphen characters',
  })
  departmentScope?: string;
}

export class UpdateCalendarEventDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(CALENDAR_CATEGORIES)
  category?: (typeof CALENDAR_CATEGORIES)[number];

  @IsOptional()
  @IsDateString()
  eventDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9_-]{2,32}$/, {
    message:
      'departmentScope must be 2-32 alphanumeric, underscore, or hyphen characters',
  })
  departmentScope?: string;
}
