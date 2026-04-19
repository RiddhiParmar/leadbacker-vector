import { Type } from 'class-transformer';
import { 
  IsString, 
  IsNotEmpty, 
  IsMongoId,
  IsNumber,
  Min,
  Max,
  IsOptional,
  ValidateNested,
  IsArray,
  IsEnum,
  IsDateString,
  IsBoolean
} from 'class-validator';
import { Types } from 'mongoose';
import { SurveyTriggerType, WorkModel } from '../enum/survey.enum';

export class SurveyResponseDto {
  @IsString()
  @IsNotEmpty()
  indexName!: string; // e.g., "Work-Life Index"

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  score?: number;

  @IsOptional()
  @IsString()
  comment?: string; // The comment specifically for THIS question
}

export class SurveyTriggerDto {

  @IsNotEmpty()
  @IsEnum(SurveyTriggerType)
  type!: SurveyTriggerType;

  @IsOptional()
  @IsString()
  reason?: string; // e.g., "Post-Acquisition Integration", "Q3 Performance Review"

  @IsDateString()
  @IsNotEmpty()
  startDate!: string; // When the event/pulse began

  @IsOptional()
  @IsDateString()
  endDate?: string; // When the event/pulse concluded (if finished)
}


export class SurveyDto {
  @IsNotEmpty()
  @IsMongoId()
  clientId!: string; // ID of source system (System A, B, etc.)

  @IsString() 
  @IsNotEmpty()
  surveyId!: string; // The specific Campaign (e.g., "2026-IT-PULSE")

  @IsNotEmpty()
  @IsString()
  externalId!: string; // The individual response ID (e.g., "user123-2026-09-01")

  @IsNotEmpty()
  @IsString()
  role!: string; // Essential for "Leadbacker" logic

  @IsString()
  @IsNotEmpty()
  department!: string; // IT, Risk, Ops — used for organizational filtering

  @IsString()
  @IsNotEmpty()
  location!: string; // Frankfurt, London, etc.

  @IsNumber()
  @IsOptional()
  @Min(0)
  tenureMonths?: number; // e.g., 24 for two years

  @IsOptional()
  @IsEnum(WorkModel)
  workModel?: WorkModel; // Critical for "Collaboration Index" context

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  previousRole?: Array<string>;

  @IsDateString()
  @IsOptional()
  lastPromotionDate?: string; // Predicts stagnation-driven churn

  @IsOptional()
  @IsNumber()
  spanOfControl?: number; // For Leads: how many direct reports?

  @IsBoolean()
  @IsOptional()
  recentOrgChange?: boolean; // Flags "System Shocks" (reorgs/layoffs)

  @ValidateNested()
  @Type(() => SurveyTriggerDto)
  @IsNotEmpty()
  trigger!: SurveyTriggerDto; // New Strategic Context

  // Dynamic Scores: Maps category names to 0-100 values
  @ValidateNested({ each: true })
  @Type(() => SurveyResponseDto)
  @IsArray()
  @IsNotEmpty()
  responses!: SurveyResponseDto[];
}
