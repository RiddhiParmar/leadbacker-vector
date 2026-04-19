import { registerAs } from '@nestjs/config';
import { ENV_NAMESPACES } from '../config.tokens';

export default registerAs(ENV_NAMESPACES.SWAGGER, () => {
  return {
    endpoint: 'api/docs',
    title: 'Leadbacker API',
    description: 'Leadbacker Nest API ',
    version: '1.0',
    customOptions: {
      customSiteTitle: 'Leadbacker Doc',
    },
  };
});
