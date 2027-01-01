import { GetItemCommand } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { DEFAULT_SMS_SETTINGS, type SmsSettings } from '@handyman/contracts';
import { dynamo, env } from '../aws.js';

const CACHE_MS = 60_000;
let cached: { at: number; settings: SmsSettings } | undefined;

/**
 * SMS settings: the CONFIG / sms item, over this environment's defaults
 * (SMS_DEFAULTS, set by Terraform), over the contract defaults. Cached for a
 * minute, so a change by staff takes effect within a minute.
 */
export async function loadSmsSettings(now = Date.now()): Promise<SmsSettings> {
  if (cached && now - cached.at < CACHE_MS) return cached.settings;

  const out = await dynamo.send(
    new GetItemCommand({
      TableName: env('TABLE_NAME'),
      Key: { PK: { S: 'CONFIG' }, SK: { S: 'sms' } },
    }),
  );

  const settings = {
    ...DEFAULT_SMS_SETTINGS,
    ...pick(JSON.parse(process.env['SMS_DEFAULTS'] ?? '{}') as Record<string, unknown>),
    ...pick(out.Item ? unmarshall(out.Item) : {}),
  };
  cached = { at: now, settings };
  return settings;
}

/** Whether SMS may go only to the test numbers (dev). Set by Terraform, not by staff. */
export function testNumbersOnly(): boolean {
  return process.env['SMS_TEST_NUMBERS_ONLY'] === 'true';
}

/** For tests only. */
export function clearSmsSettingsCache(): void {
  cached = undefined;
}

/** Keeps only well-formed settings fields, so a bad item cannot break sign-up. */
function pick(source: Record<string, unknown>): Partial<SmsSettings> {
  const out: Partial<SmsSettings> = {};
  for (const key of ['perNumberPerHour', 'perNumberPerDay', 'dailyTotal'] as const) {
    const value = Number(source[key]);
    if (source[key] !== undefined && Number.isInteger(value) && value >= 0) out[key] = value;
  }
  for (const key of ['allowedCountryCodes', 'testNumbers'] as const) {
    const value = source[key];
    const list = value instanceof Set ? [...value] : value;
    if (Array.isArray(list) && list.every((item) => typeof item === 'string')) out[key] = list;
  }
  return out;
}
