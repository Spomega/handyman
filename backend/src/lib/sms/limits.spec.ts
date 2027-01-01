import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DEFAULT_SMS_SETTINGS } from '@handyman/contracts';
import { fakeDynamo, sent } from '../../test-support.js';
import { counters, reachedLimit, takeSms } from './limits.js';

const phone = '+233241234567';
const now = new Date('2027-01-01T14:30:00Z');

function cancelled(codes: string[]) {
  return new TransactionCanceledException({
    message: 'cancelled',
    $metadata: {},
    CancellationReasons: codes.map((Code) => ({ Code })),
  });
}

describe('counters', () => {
  it('keys hour and day counters by a hash of the number, and a daily total', () => {
    const list = counters(phone, now);
    expect(list.map((c) => [c.limit, c.sk])).toEqual([
      ['perNumberPerHour', 'HOUR#2027010114'],
      ['perNumberPerDay', 'DAY#20270101'],
      ['dailyTotal', 'DAY#20270101'],
    ]);
    const [hour, , total] = list;
    expect(total?.pk).toBe('SMSCOUNT#ALL');
    expect(hour?.pk).toMatch(/^SMSCOUNT#[\w-]{22}$/);
    expect(hour?.pk).not.toContain('241234567');
    expect(hour?.expiresAt).toBeGreaterThan(now.getTime() / 1000);
  });
});

describe('takeSms', () => {
  beforeEach(() => vi.stubEnv('TABLE_NAME', 'table'));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('counts all three limits in one transaction, each with its limit', async () => {
    const spy = fakeDynamo(() => ({}));
    expect(await takeSms(phone, DEFAULT_SMS_SETTINGS, now)).toBeNull();
    const [call] = sent(spy);
    expect(call?.name).toBe('TransactWriteItemsCommand');
    const items = call?.input['TransactItems'] as {
      Update: { ExpressionAttributeValues: Record<string, { N: string }> };
    }[];
    expect(items.map((item) => item.Update.ExpressionAttributeValues[':limit']?.N)).toEqual([
      '3',
      '5',
      '200',
    ]);
  });

  it('returns the limit whose condition failed', async () => {
    fakeDynamo(() => {
      throw cancelled(['None', 'None', 'ConditionalCheckFailed']);
    });
    expect(await takeSms(phone, DEFAULT_SMS_SETTINGS, now)).toBe('dailyTotal');
  });

  it('rethrows other failures', async () => {
    fakeDynamo(() => {
      throw cancelled(['TransactionConflict', 'None', 'None']);
    });
    await expect(takeSms(phone, DEFAULT_SMS_SETTINGS, now)).rejects.toThrow();
  });
});

describe('reachedLimit', () => {
  beforeEach(() => vi.stubEnv('TABLE_NAME', 'table'));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('reports a counter at its limit without counting', async () => {
    const day = counters(phone, now)[1];
    const spy = fakeDynamo(() => ({
      Responses: { table: [{ PK: { S: day?.pk }, SK: { S: day?.sk }, count: { N: '5' } }] },
    }));
    expect(await reachedLimit(phone, DEFAULT_SMS_SETTINGS, now)).toBe('perNumberPerDay');
    expect(sent(spy).map((c) => c.name)).toEqual(['BatchGetItemCommand']);
  });

  it('returns null when nothing has been sent', async () => {
    fakeDynamo(() => ({ Responses: { table: [] } }));
    expect(await reachedLimit(phone, DEFAULT_SMS_SETTINGS, now)).toBeNull();
  });
});
