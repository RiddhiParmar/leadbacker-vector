import { registerAs } from '@nestjs/config';
import { ENV_NAMESPACES } from '../config.tokens';

export default registerAs(ENV_NAMESPACES.AWS, () => {
  return {
    region: process.env.AWS_REGION || 'ap-south-1',
    awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
    awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    pii: {
      enabled: process.env.AWS_PII_ENABLED === 'true',
      languageCode: process.env.AWS_PII_LANGUAGE_CODE || 'en',
    },
  };
});
