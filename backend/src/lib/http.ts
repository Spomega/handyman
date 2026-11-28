import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import type { ApiError } from '@handyman/contracts';

/** Builds a JSON response for API Gateway HTTP API (payload format 2.0). */
export function json<T>(statusCode: number, body: T): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function error(statusCode: number, code: string, message: string): APIGatewayProxyResultV2 {
  return json<ApiError>(statusCode, { code, message });
}
