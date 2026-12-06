import type { SQSEvent, SQSRecord } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { handler } from './handler.js';

const record = (messageId: string, body: string) => ({ messageId, body }) as SQSRecord;

describe('workers handler', () => {
  it('reports only the messages that failed', async () => {
    const event = { Records: [record('1', '{}'), record('2', 'not json')] } as SQSEvent;
    await expect(handler(event)).resolves.toEqual({
      batchItemFailures: [{ itemIdentifier: '2' }],
    });
  });
});
