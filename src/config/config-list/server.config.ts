import { registerAs } from '@nestjs/config';
import { ENV_NAMESPACES, NODE_ENV } from '../config.tokens';

export default registerAs(ENV_NAMESPACES.SERVER, () => {
  const portEnv = process.env.PORT;
  return {
    port: portEnv ? parseInt(portEnv, 10) : 8080,
    host: process.env.HOST || '0.0.0.0',
    environment: process.env.NODE_ENV || NODE_ENV.DEVELOPMENT,
    cors: {
      origin: process.env?.CORS_ORIGIN?.split(',') || [
        process.env.FRONTEND_BASEURL,
      ],
      allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Accept',
        'Content-Type',
        'Authorization',
        'x-verification-signature',
        'access-token',
        'x-api-key'
      ],
      methods: ['GET', 'PUT', 'OPTIONS', 'POST', 'DELETE', 'PATCH'],
    },
      leadBackerApiKey: process.env.API_KEY,
  };
});
