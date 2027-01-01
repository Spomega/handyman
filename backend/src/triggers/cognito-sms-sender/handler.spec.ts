import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { clearSecretCache, ssm } from '../../lib/aws.js';
import { clearSmsSettingsCache } from '../../lib/sms/settings.js';
import { fakeDynamo, invoke } from '../../test-support.js';
import { handler } from './handler.js';

vi.mock('@aws-crypto/client-node', () => ({
  CommitmentPolicy: { REQUIRE_ENCRYPT_ALLOW_DECRYPT: 'x' },
  KmsKeyringNode: class {
    readonly fake = true;
  },
  buildClient: () => ({ decrypt: async () => ({ plaintext: Buffer.from('123456') }) }),
}));

const phone = '+233241234567';

function smsEvent(triggerSource = 'CustomSMSSender_SignUp', phoneNumber = phone) {
  return {
    triggerSource,
    request: {
      type: 'customSMSSenderRequestV1',
      code: 'ZW5jcnlwdGVk',
      userAttributes: { phone_number: phoneNumber },
    },
  };
}

/** DynamoDB: optional CONFIG item, and the transaction's outcome. */
function table(config: Record<string, unknown> | null, transaction: () => unknown = () => ({})) {
  return fakeDynamo((name) => {
    if (name === 'GetItemCommand')
      return config ? { Item: marshall({ PK: 'CONFIG', SK: 'sms', ...config }) } : {};
    if (name === 'TransactWriteItemsCommand') return transaction();
    throw new Error(`unexpected ${name}`);
  });
}

describe('custom SMS sender trigger', () => {
  const fetchMock = vi.fn();
  const logs: string[] = [];

  beforeEach(() => {
    vi.stubEnv('TABLE_NAME', 'table');
    vi.stubEnv('CODE_KEY_ARN', 'arn:aws:kms:eu-west-1:000000000000:key/k');
    vi.stubEnv('SMS_API_KEY_PARAM', '/handyman/test/sms/api-key');
    vi.stubEnv('SMS_SENDER_ID', 'Handyman');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 'success' })));
    vi.spyOn(ssm, 'send').mockResolvedValue({ Parameter: { Value: 'test-key' } } as never);
    for (const level of ['info', 'warn', 'error'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logs.push(JSON.stringify(args));
      });
    }
    clearSmsSettingsCache();
    clearSecretCache();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
    logs.length = 0;
  });

  it('decrypts the code and sends it through Arkesel', async () => {
    table(null);
    await invoke(handler, smsEvent());
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://sms.arkesel.com/api/v2/sms/send');
    expect((init.headers as Record<string, string>)['api-key']).toBe('test-key');
    expect(JSON.parse(init.body as string)).toEqual({
      sender: 'Handyman',
      message: 'Your Handyman code is 123456. Do not share it with anyone.',
      recipients: ['233241234567'],
    });
  });

  it('never logs the code or the full number', async () => {
    table(null);
    await invoke(handler, smsEvent());
    expect(logs.join('\n')).not.toMatch(/123456|241234567/);
  });

  it.each([
    'CustomSMSSender_ResendCode',
    'CustomSMSSender_ForgotPassword',
    'CustomSMSSender_VerifyUserAttribute',
  ])('sends for %s', async (source) => {
    table(null);
    await invoke(handler, smsEvent(source));
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('does not send to a number from a country not allowed', async () => {
    const send = table(null);
    await invoke(handler, smsEvent('CustomSMSSender_ResendCode', '+447911123456'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1); // settings only, nothing counted
  });

  it('sends only to test numbers where that is switched on', async () => {
    vi.stubEnv('SMS_TEST_NUMBERS_ONLY', 'true');
    table({ testNumbers: ['+233501234567'] });
    await invoke(handler, smsEvent());
    expect(fetchMock).not.toHaveBeenCalled();

    clearSmsSettingsCache();
    table({ testNumbers: [phone] });
    await invoke(handler, smsEvent());
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('stops and writes the alert marker when the daily total is reached', async () => {
    table(null, () => {
      throw new TransactionCanceledException({
        message: 'cancelled',
        $metadata: {},
        CancellationReasons: [
          { Code: 'None' },
          { Code: 'None' },
          { Code: 'ConditionalCheckFailed' },
        ],
      });
    });
    await invoke(handler, smsEvent());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logs.join('\n')).toContain('SMS_DAILY_LIMIT_REACHED');
  });

  it('fails when Arkesel refuses, so the error alarm counts it', async () => {
    table(null);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: 'error', message: 'Insufficient balance' }), {
        status: 400,
      }),
    );
    await expect(invoke(handler, smsEvent())).rejects.toThrow('Insufficient balance');
  });

  it('ignores trigger sources that send no code by SMS', async () => {
    const send = table(null);
    await invoke(handler, smsEvent('CustomSMSSender_Authentication'));
    expect(send).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
