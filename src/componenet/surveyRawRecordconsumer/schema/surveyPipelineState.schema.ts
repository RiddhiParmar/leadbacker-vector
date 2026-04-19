import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { SurveyProcessingStatus } from "../enum/survey.enum";
import { SchemaTypes } from "mongoose";

@Schema({ _id: false })
export class SurveyPipelineState {
  @Prop({ type: Boolean, default: false })
  piiProcessed!: boolean;

  @Prop({
    type: String,
    enum: SurveyProcessingStatus,
    default: SurveyProcessingStatus.PENDING,
  })
  piiStatus!: SurveyProcessingStatus;

  @Prop({
    type: String,
    enum: SurveyProcessingStatus,
    default: SurveyProcessingStatus.PENDING,
  })
  vectorizationStatus!: SurveyProcessingStatus;

  @Prop({ type: Date })
  piiProcessedAt?: Date;

  @Prop({ type: Date })
  piiProcessingStartedAt?: Date;

  @Prop({ type: String, trim: true })
  piiProcessingLeaseId?: string;

  @Prop({ type: Date })
  piiProcessingLeaseExpiresAt?: Date;

  @Prop({ type: Date })
  rawEventPublishedAt?: Date;

  @Prop({ type: Date })
  cleanEventPublishedAt?: Date;

  @Prop({ type: String, trim: true })
  lastRawEventId?: string;

  @Prop({ type: String, trim: true })
  lastCleanEventId?: string;

  @Prop({ type: String, trim: true })
  sentiment?: string;

  @Prop({ type: SchemaTypes.Mixed })
  sentimentScore?: Record<string, number>;

  @Prop({ type: Date })
  vectorizationQueuedAt?: Date;

  @Prop({ type: Date })
  vectorizationProcessedAt?: Date;

  @Prop({ type: Date })
  vectorizationProcessingStartedAt?: Date;

  @Prop({ type: String, trim: true })
  vectorizationProcessingLeaseId?: string;

  @Prop({ type: Date })
  vectorizationProcessingLeaseExpiresAt?: Date;

  @Prop({ type: String, trim: true })
  vectorizationPointId?: string;

  @Prop({ type: String })
  vectorizationFailureReason?: string;

  @Prop({ type: String })
  piiFailureReason?: string;
}

export const SurveyPipelineStateSchema =
  SchemaFactory.createForClass(SurveyPipelineState);
