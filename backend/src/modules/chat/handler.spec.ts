import type { APIGatewayProxyWebsocketEventV2, Context } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { handler } from './handler.js';

const context = {} as Context;

function socket(routeKey: string) {
  return {
    requestContext: { routeKey, connectionId: 'abc=', eventType: 'CONNECT' },
  } as unknown as APIGatewayProxyWebsocketEventV2;
}

describe('chat WebSocket', () => {
  it.each(['$connect', '$disconnect', '$default'])('accepts %s', async (routeKey) => {
    await expect(handler(socket(routeKey), context)).resolves.toEqual({ statusCode: 200 });
  });
});
