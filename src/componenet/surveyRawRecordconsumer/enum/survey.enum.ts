export enum WorkModel {
  REMOTE = 'remote',
  HYBRID = 'hybrid',
  ONSITE = 'onsite'
}

export enum SurveyTriggerType {
  ROUTINE = 'routine',      // Standard weekly/monthly pulse
  ANNUAL = 'annual',       // Yearly deep-dive
  LIFECYCLE = 'lifecycle', // Onboarding, Promotion, or Exit
  EVENT_DRIVEN = 'event',  // Specific reason (Reorg, Merger, Move)
}

export enum SurveyProcessingStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}
