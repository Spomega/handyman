import type { APIGatewayProxyEventV2, APIGatewayProxyHandlerV2, Context } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { handler as accounts } from '../modules/accounts/handler.js';
import { handler as admin } from '../modules/admin/handler.js';
import { handler as chat } from '../modules/chat/handler.js';
import { handler as jobs } from '../modules/jobs/handler.js';
import { handler as payments } from '../modules/payments/handler.js';
import { handler as professionals } from '../modules/professionals/handler.js';
import { handler as search } from '../modules/search/handler.js';

const context = {} as Context;
const event = (routeKey: string) => ({ routeKey }) as APIGatewayProxyEventV2;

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
    const result = await handler(event(`GET /${module}/health`), context, () => {});
    expect(result).toMatchObject({ statusCode: 200 });
    expect(JSON.parse((result as { body: string }).body)).toMatchObject({ module, status: 'ok' });
  });

  it('returns 404 for an unknown route', async () => {
    const result = await handler(event('GET /nope'), context, () => {});
    expect(result).toMatchObject({
      statusCode: 404,
      body: expect.stringContaining('ROUTE_NOT_FOUND'),
    });
  });
});
