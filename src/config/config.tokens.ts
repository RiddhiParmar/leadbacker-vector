/** These are the namespaces registered for config/env variables (config service) */
export enum ENV_NAMESPACES {
  AWS = 'aws',
  DATABASE = 'database',
  KAFKA = 'kafka',
  LOGGER = 'logger',
  SERVER = 'server',
  SWAGGER = 'swagger',
  QDRANT = 'qdrant',
}

/** Use this for giving reference to the collection name in Schema */
// Values will be the name of collection from DB
export enum DBCollectionNameTokens {
  SURVEY_EVENT = 'survey_event',
}

/** These are the names of the name of route base path */
export enum RoutePath {
  CLIENT = 'client',
}

/** Node Environment */
export enum NODE_ENV {
  LOCAL = 'local',
  DEVELOPMENT = 'development',
  PRODUCTION = 'production',
}
