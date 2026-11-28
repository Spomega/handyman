import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import type { HealthResponse, ModuleName } from '@handyman/contracts';
import { json } from './http.js';

export function health(module: ModuleName, now: Date = new Date()): APIGatewayProxyResultV2 {
  return json<HealthResponse>(200, { module, status: 'ok', time: now.toISOString() });
}
