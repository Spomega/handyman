import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';

/**
 * Background worker: reads SQS messages (payment-provider webhooks,
 * outgoing notifications). Returns partial batch failures so one bad
 * message does not block the rest; failed messages go to the dead-letter
 * queue after the queue's retry limit.
 */
export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      // Message types are handled here as the features land (HAN-8, HAN-10).
      JSON.parse(record.body);
    } catch {
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
}
