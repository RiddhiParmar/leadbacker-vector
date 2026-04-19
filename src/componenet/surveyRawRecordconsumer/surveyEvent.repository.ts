import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model,  } from 'mongoose';
import { SchemaRepository } from '../../common/database/schema.repository';
import { SurveyEvent, SurveyEventDocument } from './schema/surveyEvent.schema';


@Injectable()
export class SurveyEventRepository extends SchemaRepository<SurveyEventDocument> {
  /**
   * Repository wrapper around the surveyEvent collection.
   * @param {Model<SurveyEventDocument>} Model
   */
  constructor(
    @InjectModel(SurveyEvent.name)
    private readonly surveyEventModel: Model<SurveyEventDocument>,
  ) {
    super(surveyEventModel);
  }
}
