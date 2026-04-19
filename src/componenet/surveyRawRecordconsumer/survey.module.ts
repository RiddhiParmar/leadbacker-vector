import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SurveyEvent, SurveyEventSchema } from './schema/surveyEvent.schema';
import { PiiModule } from '../../service/pii/pii.module';
import { VectorStoreModule } from '../../service/vector-store/vector-store.module';
import { SurveyRawRecordConsumer } from './surveyRawRecord.consumer';
import { SurveyConsumerService } from './surveyRawRecord.consumer.service';
import { SurveyEventRepository } from './surveyEvent.repository';

@Module({
  imports: [
    PiiModule,
    VectorStoreModule,
    MongooseModule.forFeature([
      { name: SurveyEvent.name, schema: SurveyEventSchema },
    ]),
  ],
  controllers: [SurveyRawRecordConsumer],
  providers: [SurveyConsumerService, SurveyEventRepository],
  exports: [SurveyConsumerService, SurveyEventRepository],
})
export class SurveyModule {}
