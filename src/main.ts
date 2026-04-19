import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger as Pino } from 'nestjs-pino';
import { AppModule } from './app.module';
import { ENV_NAMESPACES, NODE_ENV } from './config/config.tokens';
import { swagger } from './common/swagger/swagger';
import { GlobalExceptionFilter } from './common/filters';

const logger = new Logger('main');

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Get env variables service
  const configService = app.get(ConfigService);

  app.connectMicroservice(configService.get(`${ENV_NAMESPACES.KAFKA}`));

  await app.startAllMicroservices();
    logger.log(`Kafka consumer started`);

  app.useLogger(app.get(Pino));

  // Swagger config
  if (
    [NODE_ENV.DEVELOPMENT, NODE_ENV.LOCAL].includes(
      configService.get(`${ENV_NAMESPACES.SERVER}.environment`)!
    )
  ) {
    swagger(app, configService);
  }

  // Register global middleware/services/plugins
   app.useGlobalFilters(new GlobalExceptionFilter());
   app.useGlobalPipes(new ValidationPipe({
    whitelist: true,     // Strips away fields not in the DTO
    transform: true,     // Automatically transforms payloads to DTO instances
  }));

  app.enableShutdownHooks();
  
  const port = configService.get<number>(`${ENV_NAMESPACES.SERVER}.port`)!;
  const host = configService.get<string>(`${ENV_NAMESPACES.SERVER}.host`)!;

  await app.listen(port, host);
  logger.log(`Application is running on: ${await app.getUrl()}`);
}

// start single instance of the server
bootstrap().catch((err) => {
  logger.error({ err }, `Error in bootstrap() start-up`);
});
