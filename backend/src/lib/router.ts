import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyHandlerV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import type { ModuleName } from '@handyman/contracts';
import { error } from './http.js';
import { health } from './health.js';

/** Path parameters captured from `{name}` segments, for example `{ id: 'J123' }`. */
export type PathParams = Readonly<Record<string, string>>;

export type Route = (
  event: APIGatewayProxyEventV2,
  params: PathParams,
) => Promise<APIGatewayProxyResultV2>;

interface CompiledRoute {
  method: string;
  segments: string[];
  route: Route;
}

/**
 * Creates the Lambda handler for one module.
 *
 * API Gateway sends every request for the module to this function through
 * two routes, `ANY /<module>` and `ANY /<module>/{proxy+}`, so new endpoints
 * need no Terraform change. Routes are matched here on method and path:
 *
 *   createModuleHandler('jobs', {
 *     'POST /jobs': createJob,
 *     'GET /jobs/{id}': getJob,
 *   });
 *
 * Every module also answers `GET /<module>/health`.
 *
 * CORS preflights (`OPTIONS`) reach the function through unauthenticated
 * `OPTIONS` routes and get an empty 204. API Gateway adds the CORS headers
 * from the API's CORS settings, and only for allowed origins.
 */
export function createModuleHandler(
  module: ModuleName,
  routes: Record<string, Route> = {},
): APIGatewayProxyHandlerV2 {
  const table = Object.entries({
    [`GET /${module}/health`]: (async () => health(module)) as Route,
    ...routes,
  }).map(([key, route]) => compile(key, route));

  return async (event) => {
    const method = event.requestContext.http.method.toUpperCase();
    const path = event.rawPath;
    if (method === 'OPTIONS') return { statusCode: 204 };

    let pathMatched = false;
    for (const candidate of table) {
      const params = match(candidate.segments, path);
      if (!params) continue;
      pathMatched = true;
      if (candidate.method === method) return candidate.route(event, params);
    }

    return pathMatched
      ? error(405, 'METHOD_NOT_ALLOWED', `${method} is not allowed on ${path}`)
      : error(404, 'ROUTE_NOT_FOUND', `No route for ${method} ${path}`);
  };
}

function compile(key: string, route: Route): CompiledRoute {
  const [method, path, ...rest] = key.split(' ');
  if (!method || !path?.startsWith('/') || rest.length > 0) {
    throw new Error(`Invalid route "${key}". Use "METHOD /path", for example "GET /jobs/{id}".`);
  }
  return { method: method.toUpperCase(), segments: split(path), route };
}

function match(pattern: string[], path: string): PathParams | undefined {
  const parts = split(path);
  if (parts.length !== pattern.length) return undefined;

  const params: Record<string, string> = {};
  for (const [index, segment] of pattern.entries()) {
    const part = parts[index] as string;
    if (segment.startsWith('{') && segment.endsWith('}')) {
      params[segment.slice(1, -1)] = decodeURIComponent(part);
    } else if (segment !== part) {
      return undefined;
    }
  }
  return params;
}

function split(path: string): string[] {
  return path.split('/').filter((segment) => segment.length > 0);
}
