import {
  BatchGetItemCommand,
  TransactWriteItemsCommand,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import type { SmsSettings } from '@handyman/contracts';
import { createHash } from 'node:crypto';
import { dynamo, env } from '../aws.js';

export type SmsLimit = 'perNumberPerHour' | 'perNumberPerDay' | 'dailyTotal';

interface Counter {
  limit: SmsLimit;
  pk: string;
  sk: string;
  /** Epoch seconds; DynamoDB's TTL deletes the counter some time after. */
  expiresAt: number;
}

/**
 * Counter items, one per limit. Times are UTC (Ghana's time zone). The number
 * is hashed so the key doesn't show it; the hash only hides it from casual view.
 *
 *   SMSCOUNT#<hash>  HOUR#2027010114   codes to one number this hour
 *   SMSCOUNT#<hash>  DAY#20270101      codes to one number today
 *   SMSCOUNT#ALL     DAY#20270101      codes to all numbers today
 */
export function counters(phone: string, now: Date): Counter[] {
  const stamp = now.toISOString().replace(/\D/g, '');
  const hour = stamp.slice(0, 10);
  const day = stamp.slice(0, 8);
  const seconds = Math.floor(now.getTime() / 1000);
  const number = `SMSCOUNT#${createHash('sha256').update(phone).digest('base64url').slice(0, 22)}`;

  return [
    { limit: 'perNumberPerHour', pk: number, sk: `HOUR#${hour}`, expiresAt: seconds + 2 * 3600 },
    { limit: 'perNumberPerDay', pk: number, sk: `DAY#${day}`, expiresAt: seconds + 2 * 86400 },
    { limit: 'dailyTotal', pk: 'SMSCOUNT#ALL', sk: `DAY#${day}`, expiresAt: seconds + 2 * 86400 },
  ];
}

/** The first limit the number has already reached, without counting. For pre sign-up. */
export async function reachedLimit(
  phone: string,
  settings: SmsSettings,
  now = new Date(),
): Promise<SmsLimit | null> {
  const table = env('TABLE_NAME');
  const list = counters(phone, now);
  const out = await dynamo.send(
    new BatchGetItemCommand({
      RequestItems: {
        [table]: { Keys: list.map((c) => ({ PK: { S: c.pk }, SK: { S: c.sk } })) },
      },
    }),
  );
  const items = out.Responses?.[table] ?? [];
  for (const counter of list) {
    const item = items.find((i) => i['PK']?.S === counter.pk && i['SK']?.S === counter.sk);
    if (Number(item?.['count']?.N ?? 0) >= settings[counter.limit]) return counter.limit;
  }
  return null;
}

/**
 * Counts one code against every limit in a single transaction. If any limit
 * is already reached nothing is counted, and that limit is returned; the
 * caller must then not send. Returns null when the code may be sent.
 */
export async function takeSms(
  phone: string,
  settings: SmsSettings,
  now = new Date(),
): Promise<SmsLimit | null> {
  const list = counters(phone, now);
  try {
    await dynamo.send(
      new TransactWriteItemsCommand({
        TransactItems: list.map((c) => ({
          Update: {
            TableName: env('TABLE_NAME'),
            Key: { PK: { S: c.pk }, SK: { S: c.sk } },
            UpdateExpression: 'SET expiresAt = if_not_exists(expiresAt, :expires) ADD #count :one',
            ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
            ExpressionAttributeNames: { '#count': 'count' },
            ExpressionAttributeValues: {
              ':one': { N: '1' },
              ':limit': { N: String(settings[c.limit]) },
              ':expires': { N: String(c.expiresAt) },
            },
          },
        })),
      }),
    );
    return null;
  } catch (error) {
    if (!(error instanceof TransactionCanceledException)) throw error;
    const index = error.CancellationReasons?.findIndex((r) => r.Code === 'ConditionalCheckFailed');
    const hit = index === undefined ? undefined : list[index];
    if (!hit) throw error;
    return hit.limit;
  }
}
