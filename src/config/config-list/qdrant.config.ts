import { registerAs } from '@nestjs/config';
import { ENV_NAMESPACES } from '../config.tokens';

export default registerAs(ENV_NAMESPACES.QDRANT, () => {
  return {
    qdrantUrl:process.env.QDRANT_URL,
    qdrantApiKey: process.env.QDRANT_API_KEY,
    qdrantCollection:process.env.QDRANT_COLLECTION || 'survey_clean_record',
    qdrantDistance: process.env.QDRANT_DISTANCE || 'Cosine',
    ollamaEmbedUrl: process.env.OLLAMA_EMBED_URL ||
      'http://host.docker.internal:11434/api/embeddings',
    ollamaEmbedModel:
      process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
  };
});
