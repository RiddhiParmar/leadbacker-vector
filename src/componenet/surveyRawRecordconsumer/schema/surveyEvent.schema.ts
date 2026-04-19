import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';
import { SurveyProcessingStatus } from '../enum/survey.enum';
import { DBCollectionNameTokens } from '../../../config/config.tokens';
import { SurveyPipelineState, SurveyPipelineStateSchema } from './surveyPipelineState.schema';

export type SurveyEventDocument = SurveyEvent & Document;

@Schema({ timestamps: true, collection: DBCollectionNameTokens.SURVEY_EVENT })
export class SurveyEvent {
  @Prop({ type: SchemaTypes.ObjectId })
  _id!: Types.ObjectId;

  @Prop({ type: SchemaTypes.Mixed })
  sourcePayload!: Record<string, string>;

  @Prop({ type: SchemaTypes.Mixed })
  sanitizedPayload?: Record<string, unknown>;

  @Prop({
    type: SurveyPipelineStateSchema,
    required: true,
    default: () => ({
      piiProcessed: false,
      piiStatus: SurveyProcessingStatus.PENDING,
      vectorizationStatus: SurveyProcessingStatus.PENDING,
    }),
  })
  pipelineState!: SurveyPipelineState;
  
  @Prop({ default: false })
  isArchived!: boolean;
}

export const SurveyEventSchema = SchemaFactory.createForClass(SurveyEvent);
