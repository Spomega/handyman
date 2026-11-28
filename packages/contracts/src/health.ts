import type { ModuleName } from './modules.js';

/** Response of GET /<module>/health. */
export interface HealthResponse {
  module: ModuleName;
  status: 'ok';
  /** ISO 8601 timestamp of when the response was produced. */
  time: string;
}
