export const SURVEY_KAFKA_TOPICS = {
  SURVEY_RAW_RECORD: 'survey_raw_record',
} as const;

export class SurveyRawRecordEventDto {
  surveyId!: string;
  eventId!: string;
  payload!: Record<string, unknown>;
  emittedAt!: string;
}

export class SurveyCleanRecordEventDto {
  surveyId!: string;
  eventId!: string;
  piiProcessed!: boolean;
  sentiment?: string | null;
  sentimentScore?: Record<string, number> | null;
  cleanedPayload!: Record<string, unknown>;
  emittedAt!: string;
}
