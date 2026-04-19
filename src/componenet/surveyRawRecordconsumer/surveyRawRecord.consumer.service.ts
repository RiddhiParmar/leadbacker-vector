import {
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { Types } from 'mongoose';
import { PinoLogger } from 'nestjs-pino';
import { PiiService } from '../../service/pii/pii.service';
import { ENV_NAMESPACES } from '../../config/config.tokens';
import { VectorStoreService } from '../../service/vector-store/vector-store.service';
import { SurveyEventRepository } from './surveyEvent.repository';
import { SurveyEventDocument } from './schema/surveyEvent.schema';
import { SurveyRawRecordEventDto } from './dto/survey.events';
import { SurveyProcessingStatus } from './enum/survey.enum';
import { SurveyDto } from './dto/survey.dto';

@Injectable()
export class SurveyConsumerService {
  private readonly piiLeaseMs: number;

  constructor(
    private readonly surveyEventRepository: SurveyEventRepository,
    private readonly piiService: PiiService,
    private readonly vectorStoreService: VectorStoreService,
    private readonly configService: ConfigService, // Added ConfigService
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SurveyConsumerService.name);
    this.piiLeaseMs =
      this.configService.get<number>(`${ENV_NAMESPACES.KAFKA}.piiLeaseMs`) ||
      300000;
  }

  /**
   * Main pipeline entry point for processing raw survey records.
   * Orchestrates: Persistence -> Claiming -> PII Cleaning -> Vector Storage.
   */
  async processPiiForSurvey(message: SurveyRawRecordEventDto): Promise<void> {
    const leaseId = randomUUID();
    const leaseExpiresAt = new Date(Date.now() + this.piiLeaseMs);

    // 1. Atomic Claim (Find-or-Create + distributed lock)
    const claimedRecord = await this.findAndClaimRecord(message, leaseId, leaseExpiresAt);

    if (!claimedRecord) {
      this.logger.info(
        { surveyId: message.surveyId }, 
        'Skipping: Record is either already completed or currently locked by another worker.'
      );
      return;
    }

    try {
      // 3. PII Cleaning & Sentiment
      const { sanitizedPayload, sentiment, sentimentScore } =
        await this.performPiiProcessing(claimedRecord.sourcePayload);

      // 4. Vector Generation & Qdrant Storage
      const pointId = await this.performVectorization(
        message.surveyId,
        sanitizedPayload,
        sentiment,
        claimedRecord.pipelineState?.vectorizationPointId,
      );

      // 5. Finalize database record
      await this.surveyEventRepository.updateOne(
        { _id: claimedRecord._id, 'pipelineState.piiProcessingLeaseId': leaseId },
        {
          sanitizedPayload,
          'pipelineState.piiStatus': SurveyProcessingStatus.COMPLETED,
          'pipelineState.piiProcessed': true,
          'pipelineState.vectorizationStatus': SurveyProcessingStatus.COMPLETED,
          'pipelineState.sentiment': sentiment,
          'pipelineState.sentimentScore': sentimentScore,
          'pipelineState.vectorizationPointId': pointId,
          'pipelineState.piiProcessedAt': new Date(),
          'pipelineState.vectorizationProcessedAt': new Date(),
          'pipelineState.piiProcessingLeaseId': null,
          'pipelineState.piiProcessingLeaseExpiresAt': null,
        },
      );

      this.logger.info({ surveyId: message.surveyId }, 'Pipeline completed successfully');
    } catch (error) {
      this.logger.error({ err: error, surveyId: message.surveyId }, 'Pipeline execution failed');
      await this.surveyEventRepository.updateOne(
        { _id: claimedRecord._id, 'pipelineState.piiProcessingLeaseId': leaseId },
        {
          'pipelineState.piiStatus': SurveyProcessingStatus.FAILED,
          'pipelineState.piiProcessingLeaseId': null,
          'pipelineState.piiProcessingLeaseExpiresAt': null,
          'pipelineState.piiFailureReason': error instanceof Error ? error.message : 'Unknown error',
        },
      );
      throw error;
    }
  }

  /**
   * Atomically claims a record for processing.
   * Uses an 'upsert' to create the record if it doesn't exist, and a filter
   * to ensure we only claim records that aren't already completed or locked.
   */
  private async findAndClaimRecord(
    message: SurveyRawRecordEventDto,
    leaseId: string,
    leaseExpiresAt: Date,
  ): Promise<SurveyEventDocument | null> {
  const now = new Date();

  // Validate surveyId
  if (!message?.surveyId || !Types.ObjectId.isValid(message.surveyId)) {
    throw new Error('Invalid surveyId');
  }

  const _id = new Types.ObjectId(message.surveyId);

  try {
    // =====================================================
    // Ensure document exists (SAFE UPSERT)
    // =====================================================
    await this.surveyEventRepository.findOneAndUpdate(
      { _id },
      {
        $setOnInsert: {
          sourcePayload: message.payload,
          'pipelineState.rawEventPublishedAt': now,
          'pipelineState.lastRawEventId': message.eventId,
          'pipelineState.piiStatus': SurveyProcessingStatus.PENDING,
          'pipelineState.vectorizationStatus': SurveyProcessingStatus.PENDING,
        },
      },
      {
        upsert: true,
      },
    );

    // =====================================================
    // Acquire lock (STRICT STATE CONTROL)
    // =====================================================
    const doc = await this.surveyEventRepository.findOneAndUpdate(
      {
        _id,

        //ONLY allow valid states (NO COMPLETED RESET)
        'pipelineState.piiStatus': {
          $in: [
            SurveyProcessingStatus.PENDING,
            SurveyProcessingStatus.FAILED,
          ],
        },

        // Lease control
        $or: [
          { 'pipelineState.piiProcessingLeaseExpiresAt': { $exists: false } },
          { 'pipelineState.piiProcessingLeaseExpiresAt': { $lte: now } },
          { 'pipelineState.piiProcessingLeaseId': leaseId }, // re-entrant
        ],
      },
      {
        $set: {
          'pipelineState.piiStatus': SurveyProcessingStatus.PROCESSING,
          'pipelineState.piiProcessingStartedAt': now,
          'pipelineState.piiProcessingLeaseId': leaseId,
          'pipelineState.piiProcessingLeaseExpiresAt': leaseExpiresAt,
        },
      },
      {
        new: true,
      },
    );

    // =====================================================
    // Could not acquire lock (already processing or done)
    // =====================================================
    if (!doc) {
      this.logger.info(
        { surveyId: message.surveyId },
        'PII lock not acquired (already processing or completed)',
      );
      return null;
    }

    // =====================================================
    // SUCCESS
    // =====================================================
    this.logger.debug(
      { surveyId: message.surveyId },
      'PII processing started',
    );

    return doc;

  } catch (error: any) {
    // =====================================================
    // Handle race condition (duplicate insert)
    // =====================================================
    if (error?.code === 11000) {
      this.logger.warn(
        { surveyId: message.surveyId },
        'Duplicate insert race handled',
      );
      return null;
    }

    this.logger.error(
      { error, surveyId: message.surveyId },
      'Unexpected error in claimForPII',
    );

    throw error;
  }
}


  /**
   * Processes the raw survey payload to remove PII and detect sentiment.
   * Handles payload parsing if the source is stored as a JSON string.
   *
   * @param sourcePayload The raw payload from the survey event.
   * @returns An object containing the cleaned payload, detected sentiment, and scores.
   */
  private async performPiiProcessing(sourcePayload: Record<string, string>): Promise<{
    sanitizedPayload: Record<string, unknown>;
    sentiment?: string;
    sentimentScore: Record<string, number> | null;
  }> {
    const sourceData = (
      typeof sourcePayload?.value === 'string'
        ? JSON.parse(sourcePayload.value)
        : sourcePayload.value
    ) as SurveyDto;

    const piiResult = await this.piiService.processSurveyPayload(sourceData);

    return {
      sanitizedPayload: piiResult.sanitizedSurvey as unknown as Record<string, unknown>,
      sentiment: piiResult.sentiment,
      sentimentScore: piiResult.sentimentScore,
    };
  }

  /**
   * Generates embeddings for the cleaned survey data and stores/updates them in Qdrant.
   * Ensures the target collection exists before upserting.
   *
   * @param surveyId The unique identifier for the survey record.
   * @param cleanedPayload The survey data after PII removal.
   * @param sentiment The detected sentiment.
   * @param existingPointId Optional existing UUID for the point in Qdrant.
   * @returns The point ID (UUID) used for the vector storage.
   */
  private async performVectorization(
    surveyId: string,
    sanitizedPayload: Record<string, unknown>,
    sentiment?: string,
    existingPointId?: string,
  ): Promise<string> {
    const pointId = existingPointId || randomUUID();
    const embeddingText = this.buildSurveyEmbeddingText(sanitizedPayload, sentiment);
    const vector = await this.vectorStoreService.embedText(embeddingText);

    const collectionName = this.vectorStoreService.defaultCollection;
    await this.vectorStoreService.ensureCollection(collectionName, vector.length);

    await this.vectorStoreService.upsertPoint({
      collectionName,
      point: {
        id: pointId,
        vector,
        payload: {
          surveyId,
          sentiment: sentiment ?? null,
          sanitizedPayload,
          embeddedAt: new Date().toISOString(),
        },
      },
      wait: true,
    });

    return pointId;
  }

  private buildSurveyEmbeddingText(cleanedPayload: Record<string, unknown>, sentiment?: string): string {
    const maxChars = Number(process.env.VECTOR_TEXT_MAX_CHARS || '8000');
    const safeString = (val: unknown) => (typeof val === 'string' ? val : val == null ? '' : String(val));

    const responses = Array.isArray(cleanedPayload['responses']) ? cleanedPayload['responses'] : [];
    const responseLines = responses.map((r: any) => 
      `Index: ${safeString(r.indexName)}\nScore: ${r.score ?? ''}\nComment: ${safeString(r.comment)}`.trim()
    );

    const base = [
      `SurveyId: ${safeString(cleanedPayload['surveyId'])}`,
      `Role: ${safeString(cleanedPayload['role'])}`,
      `Department: ${safeString(cleanedPayload['department'])}`,
      sentiment ? `Sentiment: ${sentiment}` : '',
      'Responses:',
      ...responseLines,
    ].filter(Boolean).join('\n\n');

    return base.length <= maxChars ? base : base.slice(0, maxChars);
  }
}
