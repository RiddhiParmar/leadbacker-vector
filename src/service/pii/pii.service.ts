import { Inject, Injectable } from '@nestjs/common';
import {
  ComprehendClient,
  DetectSentimentCommand,
  DetectPiiEntitiesCommand,
  PiiEntity,
  type LanguageCode
} from '@aws-sdk/client-comprehend';
import { PinoLogger } from 'nestjs-pino';
import awsConfig from '../../config/config-list/aws.config';
import { type ConfigType } from '@nestjs/config';
import { SurveyDto } from '../../componenet/surveyRawRecordconsumer/dto/survey.dto';

const EMAIL_REGEX =
  /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/gi;
const EU_PHONE_REGEX = /(?<!\w)(?:\+|00)?\d(?:[\s().-]*\d){7,14}(?!\w)/g;
const EU_ID_REGEXES = [
  /\b[A-Z]{2}\d{6,10}\b/gi,
  /\b[A-Z]{1,3}\d{5,10}[A-Z]\b/gi,
  /\b\d{9}[A-Z]\b/gi,
  /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/gi,
];

export interface ProcessedSurveyPayloadResult {
  sanitizedSurvey: SurveyDto;
  sentiment?: string;
  sentimentScore: Record<string, number> | null;
}

@Injectable()
export class PiiService {
  private readonly comprehendClient?: ComprehendClient;

  constructor(
    @Inject(awsConfig.KEY)
    private readonly awsConfiguration: ConfigType<typeof awsConfig>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(PiiService.name);

    if (this.awsConfiguration.pii.enabled) {
      this.comprehendClient = new ComprehendClient({
         region: this.awsConfiguration.region,
         credentials: {
            accessKeyId: this.awsConfiguration.awsAccessKeyId || "",
           secretAccessKey: this.awsConfiguration.awsSecretAccessKey || "",
        },
      });
    }
  }

  /**
   * Redact PII from free-text survey content and enrich it with sentiment.
   * @param {CreateSurveyDto} surveyDto
   * @returns {Promise<ProcessedSurveyPayloadResult>}
   */
  async processSurveyPayload(
    surveyDto: SurveyDto,
  ): Promise<ProcessedSurveyPayloadResult> {
    const sanitizedResponses = await Promise.all(
      surveyDto.responses.map(async (response) => ({
        ...response,
        comment: response.comment
          ? await this.redactText(response.comment)
          : response.comment,
      })),
    );

    const sanitizedSurvey = {
      ...surveyDto,
      responses: sanitizedResponses,
    };
    const sentimentTarget = sanitizedResponses
      .map((response) => response.comment?.trim())
      .filter((comment): comment is string => Boolean(comment))
      .join('\n');
    const sentimentResult = await this.detectSentiment(sentimentTarget);

    return {
      sanitizedSurvey,
      sentiment: sentimentResult?.sentiment,
      sentimentScore: sentimentResult?.sentimentScore || null,
    };
  }

  /**
   * Detect and redact PII in a text value using Amazon Comprehend.
   * When the AWS integration is disabled, the original text is returned.
   * @param {string} text
   * @returns {Promise<string>}
   */
  async redactText(text: string): Promise<string> {
    if (!text.trim()) {
      return text;
    }

    const regexMaskedText = this.regexPreMaskPii(text);

    if (!this.comprehendClient) {
      return regexMaskedText;
    }

    const command = new DetectPiiEntitiesCommand({
      Text: regexMaskedText,
      LanguageCode: this.awsConfiguration.pii.languageCode as LanguageCode,
    });

    try {
      const { Entities } = await this.comprehendClient.send(command);
      return this.applyRedactions(regexMaskedText, Entities || []);
    } catch (error) {
      this.logger.warn(
        {
          err: error,
        },
        'PII detection failed. Saving regex-masked survey comment.',
      );
      return regexMaskedText;
    }
  }

  /**
   * Replace entity ranges with typed placeholders while preserving the rest of the text.
   * Entities are processed from the end of the string to keep offsets stable.
   * @param {string} text
   * @param {PiiEntity[]} entities
   * @returns {string}
   */
  private applyRedactions(text: string, entities: PiiEntity[]): string {
    const sortedEntities = [...entities].sort(
      (left, right) => (right.BeginOffset || 0) - (left.BeginOffset || 0),
    );

    let redactedText = text;

    for (const entity of sortedEntities) {
      const beginOffset = entity.BeginOffset;
      const endOffset = entity.EndOffset;

      if (
        beginOffset === undefined ||
        endOffset === undefined ||
        beginOffset < 0 ||
        endOffset > redactedText.length ||
        beginOffset >= endOffset
      ) {
        continue;
      }

      const replacement = `[${entity.Type || 'PII'}]`;
      redactedText =
        redactedText.slice(0, beginOffset) +
        replacement +
        redactedText.slice(endOffset);
    }

    return redactedText;
  }

  /**
   * Apply quick regex masking before the AWS call so obvious patterns are never
   * sent in clear text.
   * @param {string} text
   * @returns {string}
   */
  private regexPreMaskPii(text: string): string {
    let maskedText = text.replace(EMAIL_REGEX, '[EMAIL]');
    maskedText = maskedText.replace(EU_PHONE_REGEX, '[PHONE]');

    for (const expression of EU_ID_REGEXES) {
      maskedText = maskedText.replace(expression, '[EU_ID]');
    }

    return maskedText;
  }

  /**
   * Detect overall sentiment for the survey comments that were actually answered.
   * @param {string} text
   * @returns {Promise<{ sentiment: string; sentimentScore: Record<string, number> } | null>}
   */
  private async detectSentiment(
    text: string,
  ): Promise<{ sentiment: string; sentimentScore: Record<string, number> } | null> {
    if (!text.trim() || !this.comprehendClient) {
      return null;
    }

    try {
      const response = await this.comprehendClient.send(
        new DetectSentimentCommand({
          Text: text,
          LanguageCode: this.awsConfiguration.pii.languageCode as LanguageCode,
        }),
      );

      return {
        sentiment: response.Sentiment || 'NEUTRAL',
        sentimentScore: {
          Positive: response.SentimentScore?.Positive || 0,
          Negative: response.SentimentScore?.Negative || 0,
          Neutral: response.SentimentScore?.Neutral || 0,
          Mixed: response.SentimentScore?.Mixed || 0,
        },
      };
    } catch (error) {
      this.logger.warn(
        {
          err: error,
        },
        'Sentiment detection failed. Continuing without sentiment.',
      );
      return null;
    }
  }
}
