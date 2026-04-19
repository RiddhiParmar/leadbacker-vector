import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { validateEnv } from './config/config.validation';
import databaseConfig from './config/config-list/database.config';
import loggerConfig from './config/config-list/logger.config';
import serverConfig from './config/config-list/server.config';
import swaggerConfig from './config/config-list/swagger.config';
import kafkaConfig from './config/config-list/kafka.config';
import { LoggerModule } from 'nestjs-pino';
import DatabaseModule from './common/database/database.module';
import { ENV_NAMESPACES } from './config/config.tokens';
import qdrantConfig from './config/config-list/qdrant.config';
import awsConfig from './config/config-list/aws.config';
import { SurveyModule } from './componenet/surveyRawRecordconsumer/survey.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      load: [
        serverConfig,
        databaseConfig,
        loggerConfig,
        swaggerConfig,
        kafkaConfig,
        qdrantConfig,
        awsConfig
      ],
    }),
    // Configure logging
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const loggerConfigurations = configService.get(
          `${ENV_NAMESPACES.LOGGER}.pinoHttp`,
        );
        return {
          pinoHttp: loggerConfigurations,
        };
      },
    }),
  DatabaseModule.forRoot(),
  SurveyModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
