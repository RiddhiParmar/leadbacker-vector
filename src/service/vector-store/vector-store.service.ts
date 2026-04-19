import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import axios from 'axios';
import qdrantConfig from '../../config/config-list/qdrant.config';
import { type ConfigType } from '@nestjs/config';

type QdrantDistance = 'Cosine' | 'Euclid' | 'Dot' | 'Manhattan';

type QdrantPointId = string | number;

type QdrantUpsertPoint = {
  id: QdrantPointId;
  vector: number[];
  payload?: Record<string, unknown>;
};

@Injectable()
export class VectorStoreService {

  constructor(
    @Inject(qdrantConfig.KEY)
    private readonly qdrantConfiguration: ConfigType<typeof qdrantConfig>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(VectorStoreService.name);
    
  }

  get defaultCollection(): string {
    return this.qdrantConfiguration.qdrantCollection;
  }

  async embedText(text: string): Promise<number[]> {
   const response = await axios.post(this.qdrantConfiguration.ollamaEmbedUrl, {
      model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
      prompt: text,
      stream: false
    });
    if (response.data && response.data.embedding) {
      return response.data.embedding;
    }
    throw new Error('Embedding response missing embedding vector');
  }

  async ensureCollection(collectionName: string, vectorSize: number): Promise<void> {
    if (!this.qdrantConfiguration.qdrantUrl) {
      throw new Error('QDRANT_URL is not configured');
    }
  
    try {
       const base = this.qdrantConfiguration.qdrantUrl.trim().replace(/\/$/, '');
      const url = `${base}/collections/${encodeURIComponent(collectionName)}`;
    
     const existsResponse = await axios.get(url, {
       headers: this.buildQdrantHeaders(),
       validateStatus: (status) => status === 200 || status === 404, // Don't throw on 404
     });

    if (existsResponse.status === 404) {
       this.logger.info({ collectionName, vectorSize }, 'Creating Qdrant collection');
      await axios.put(
        url,
      {
        vectors: {
          size: vectorSize,
          distance: this.qdrantConfiguration.qdrantDistance,
        },
      },
      { headers: this.buildQdrantHeaders() }
    );

    this.logger.info({ collectionName }, ' Qdrant collection ready');
  }
} catch (error:any) {
  const status = error.response?.status;
  const data = error.response?.data;
  
  throw new Error(
    `Failed to manage Qdrant collection (${status}): ${JSON.stringify(data) || error.message}`
  );
}
  }

  async upsertPoint(params: {
    collectionName?: string;
    point: QdrantUpsertPoint;
    wait?: boolean;
  }): Promise<void> {
    if (!this.qdrantConfiguration.qdrantUrl) {
      throw new Error('QDRANT_URL is not configured');
    }

    const collectionName = params.collectionName || this.qdrantConfiguration.qdrantCollection;
    const base = this.qdrantConfiguration.qdrantUrl.trim().replace(/\/$/, '');
    const wait = params.wait !== false;
    const url = `${base}/collections/${encodeURIComponent(collectionName)}/points?wait=${wait ? 'true' : 'false'}`;

    const response = await fetch(url, {
      method: 'PUT',
      headers: this.buildQdrantHeaders(),
      body: JSON.stringify({ points: [params.point] }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(
        `Qdrant upsert failed (${response.status}): ${body || response.statusText}`,
      );
    }
  }

  private buildQdrantHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (this.qdrantConfiguration.qdrantApiKey) {
      headers['api-key'] = this.qdrantConfiguration.qdrantApiKey;
    }
    return headers;
  }
}
