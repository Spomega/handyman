import type { APIGatewayProxyEventV2, APIGatewayProxyHandlerV2, Context } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { handler as accounts } from '../modules/accounts/handler.js';
import { handler as admin } from '../modules/admin/handler.js';
import { handler as chat } from '../modules/chat/handler.js';
import { handler as jobs } from '../modules/jobs/handler.js';
import { handler as payments } from '../modules/payments/handler.js';
import { handler as professionals } from '../modules/professionals/handler.js';
import { handler as search } from '../modules/search/handler.js';
import { json } from './http.js';
import { createModuleHandler } from './router.js';

const context = {} as Context;

function request(method: string, rawPath: string): APIGatewayProxyEventV2 {
  return { rawPath, requestContext: { http: { method } } } as APIGatewayProxyEventV2;
}

async function call(handler: APIGatewayProxyHandlerV2, method: string, path: string) {
  const result = (await handler(request(method, path), context, () => {})) as {
    statusCode: number;
    body: string;
  };
  return { status: result.statusCode, body: JSON.parse(result.body) as Record<string, unknown> };
}

const handlers: [string, APIGatewayProxyHandlerV2][] = [
  ['accounts', accounts],
  ['admin', admin],
  ['chat', chat],
  ['jobs', jobs],
  ['payments', payments],
  ['professionals', professionals],
  ['search', search],
];

describe.each(handlers)('%s handler', (module, handler) => {
  it('answers its health route', async () => {
    const { status, body } = await call(handler, 'GET', `/${module}/health`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ module, status: 'ok' });
  });

  it('returns 404 for an unknown path', async () => {
    const { status, body } = await call(handler, 'GET', `/${module}/nope`);
    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'ROUTE_NOT_FOUND' });
  });
});

describe('createModuleHandler', () => {
  const handler = createModuleHandler('jobs', {
    'POST /jobs': async () => json(201, { created: true }),
    'GET /jobs/{id}': async (_event, params) => json(200, params),
    'GET /jobs/{id}/quotes/{quote}': async (_event, params) => json(200, params),
  });

  it('matches on method and path', async () => {
    expect(await call(handler, 'POST', '/jobs')).toEqual({ status: 201, body: { created: true } });
  });

  it('captures path parameters', async () => {
    expect((await call(handler, 'GET', '/jobs/J1/quotes/2')).body).toEqual({
      id: 'J1',
      quote: '2',
    });
  });

  it('decodes path parameters', async () => {
    expect((await call(handler, 'GET', '/jobs/a%20b')).body).toEqual({ id: 'a b' });
  });

  it('ignores a trailing slash', async () => {
    expect((await call(handler, 'GET', '/jobs/J1/')).body).toEqual({ id: 'J1' });
  });

  it('returns 405 when the path exists but the method does not', async () => {
    const { status, body } = await call(handler, 'DELETE', '/jobs/J1');
    expect(status).toBe(405);
    expect(body).toMatchObject({ code: 'METHOD_NOT_ALLOWED' });
  });

  it('answers a CORS preflight with 204 and no body', async () => {
    const response = await handler(request('OPTIONS', '/jobs/J123'), context, () => {});
    expect(response).toEqual({ statusCode: 204 });
  });

  it('rejects a badly written route at start-up', () => {
    expect(() => createModuleHandler('jobs', { 'jobs/{id}': async () => json(200, {}) })).toThrow(
      /Invalid route/,
    );
  });
});
