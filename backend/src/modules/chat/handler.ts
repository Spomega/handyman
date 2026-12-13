import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
  APIGatewayProxyWebsocketEventV2,
  Context,
} from 'aws-lambda';
import { createModuleHandler } from '../../lib/router.js';

const http = createModuleHandler('chat');

/**
 * The chat function serves two APIs:
 * - the HTTP API, through the module router (`/chat/...`)
 * - the WebSocket API ($connect, $disconnect, $default)
 *
 * WebSocket handling is a placeholder until chat and live tracking are built
 * (HAN-6): connections are accepted and messages acknowledged. Storing
 * connection ids in the table, with an expiry, comes with that work.
 */
export async function handler(
  event: APIGatewayProxyEventV2 | APIGatewayProxyWebsocketEventV2,
  context: Context,
): Promise<APIGatewayProxyResultV2> {
  if (isWebSocket(event)) {
    return { statusCode: 200 };
  }
  return (await http(event, context, () => {})) as APIGatewayProxyResultV2;
}

function isWebSocket(
  event: APIGatewayProxyEventV2 | APIGatewayProxyWebsocketEventV2,
): event is APIGatewayProxyWebsocketEventV2 {
  return 'connectionId' in event.requestContext;
}
