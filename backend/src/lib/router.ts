import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyHandlerV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import type { ModuleName } from '@handyman/contracts';
import { error } from './http.js';
import { health } from './health.js';

type Route = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2>;

/**
 * Creates the Lambda handler for one module. Every module answers
 * GET /<module>/health; feature routes are added in `routes`, keyed by
 * API Gateway route key, for example "POST /jobs".
 */
export function createModuleHandler(
  module: ModuleName,
  routes: Record<string, Route> = {},
): APIGatewayProxyHandlerV2 {
  const table: Record<string, Route> = {
    [`GET /${module}/health`]: async () => health(module),
    ...routes,
  };

  return async (event) => {
    const route = table[event.routeKey];
    if (!route) {
      return error(404, 'ROUTE_NOT_FOUND', `No route for ${event.routeKey}`);
    }
    return route(event);
  };
}
