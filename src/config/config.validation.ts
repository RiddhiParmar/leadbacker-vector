export function validateEnv(config: Record<string, unknown>) {
  if (!config.PORT) {
    throw new Error('PORT is required');
  }
  if (!config.DATABASE_URL) {
    throw new Error('DATABASE_URL for db connection url required');
  }

  if (!config.LEADBCKER_API_KEY) {
    throw new Error(`Env variable leadbacker api key is required'`);
  }

  if (config.AWS_PII_ENABLED === 'true' && !config.AWS_REGION) {
    throw new Error('AWS_REGION is required when AWS_PII_ENABLED is true');
  }

  if (!config.KAFKA_BROKERS) {
    throw new Error('KAFKA_BROKERS is required');
  }
  return config;
}
