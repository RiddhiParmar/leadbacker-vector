import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { PinoLogger } from 'nestjs-pino';
import { SURVEY_KAFKA_TOPICS, SurveyRawRecordEventDto } from './dto/survey.events';
import { SurveyConsumerService } from './surveyRawRecord.consumer.service';

@Controller()
export class SurveyRawRecordConsumer {
  constructor(
    private readonly logger: PinoLogger,
    private readonly surveyConsumerService: SurveyConsumerService,
  ) {
    this.logger.setContext(SurveyRawRecordConsumer.name);
  }

  @EventPattern(SURVEY_KAFKA_TOPICS.SURVEY_RAW_RECORD || 'survey_raw_record')
  async handleSurveyRawRecord(
    @Payload() payload: SurveyRawRecordEventDto,
  ): Promise<void> {
    
    this.logger.info(
      {
        surveyId: payload.surveyId,
        eventId: payload.eventId,
      },
      'Received raw survey event',
    );
    await this.surveyConsumerService.processPiiForSurvey(payload);
  }

}
