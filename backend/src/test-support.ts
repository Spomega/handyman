// Helpers for unit tests: fake DynamoDB responses and Cognito trigger events.
import type { Context } from 'aws-lambda';
import { vi } from 'vitest';
import { dynamo } from './lib/aws.js';

type Command = { constructor: { name: string }; input: Record<string, unknown> };

/**
 * Replaces dynamo.send. `reply` gets each command's class name and input and
 * returns the response (or throws). Returns the spy, to inspect the calls.
 */
export function fakeDynamo(reply: (name: string, input: Record<string, unknown>) => unknown) {
  return vi
    .spyOn(dynamo, 'send')
    .mockImplementation((async (command: Command) =>
      reply(command.constructor.name, command.input)) as never);
}

/** The commands sent to a fakeDynamo spy, as class name and input. */
export function sent(
  spy: ReturnType<typeof fakeDynamo>,
): { name: string; input: Record<string, unknown> }[] {
  return spy.mock.calls.map(([command]) => {
    const c = command as unknown as Command;
    return { name: c.constructor.name, input: c.input };
  });
}

/** Calls a Lambda handler with a partial event, as Cognito would. */
export function invoke<E>(
  handler: (event: E, context: Context, callback: never) => unknown,
  event: unknown,
): Promise<unknown> {
  return Promise.resolve(handler(event as E, {} as Context, undefined as never));
}
