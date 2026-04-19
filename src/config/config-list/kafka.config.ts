import { registerAs } from '@nestjs/config';
import { ENV_NAMESPACES } from '../config.tokens';
import { Transport } from '@nestjs/microservices';

export default registerAs(ENV_NAMESPACES.KAFKA, () => {
  return {
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'leadbacker-survey-processing',
        brokers: process.env.KAFKA_BROKERS?.split(',').filter(Boolean) || ['localhost:9092'],
    },
    consumer: {
           groupId: 'survey-processing-group',
           allowAutoTopicCreation: false,
    },
    run: {
       autoCommit: true,
   },
    subscribe: {
      fromBeginning: true,
   }
  },
 }
});
