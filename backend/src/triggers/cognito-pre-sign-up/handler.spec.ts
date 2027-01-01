import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSmsSettingsCache } from '../../lib/sms/settings.js';
import { fakeDynamo, invoke } from '../../test-support.js';
import { handler } from './handler.js';

function signUp(userAttributes: Record<string, string>, termsVersion?: string) {
  return {
    triggerSource: 'PreSignUp_SignUp',
    request: { userAttributes, clientMetadata: termsVersion ? { termsVersion } : undefined },
    response: {},
  };
}

describe('pre sign-up trigger', () => {
  beforeEach(() => {
    vi.stubEnv('TABLE_NAME', 'table');
    clearSmsSettingsCache();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('lets an email sign-up through without reading limits', async () => {
    const send = fakeDynamo(() => ({}));
    const event = signUp({ email: 'a@example.com' }, 'v1');
    await expect(invoke(handler, event)).resolves.toBe(event);
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a sign-up without the accepted terms version', async () => {
    fakeDynamo(() => ({}));
    await expect(invoke(handler, signUp({ email: 'a@example.com' }))).rejects.toThrow(
      'TERMS_NOT_ACCEPTED',
    );
  });

  it('lets a Ghanaian mobile number through', async () => {
    fakeDynamo((name) => (name === 'BatchGetItemCommand' ? { Responses: { table: [] } } : {}));
    const event = signUp({ phone_number: '+233241234567' }, 'v1');
    await expect(invoke(handler, event)).resolves.toBe(event);
  });

  it('refuses a number from another country', async () => {
    fakeDynamo(() => ({}));
    await expect(invoke(handler, signUp({ phone_number: '+447911123456' }, 'v1'))).rejects.toThrow(
      'PHONE_COUNTRY_NOT_ALLOWED',
    );
  });

  it('refuses a Ghanaian landline', async () => {
    fakeDynamo(() => ({}));
    await expect(invoke(handler, signUp({ phone_number: '+233302123456' }, 'v1'))).rejects.toThrow(
      'PHONE_INVALID',
    );
  });

  it('refuses a number that has reached a limit', async () => {
    fakeDynamo((name) =>
      name === 'BatchGetItemCommand'
        ? {
            Responses: {
              table: [
                { PK: { S: 'SMSCOUNT#ALL' }, SK: { S: `DAY#${today()}` }, count: { N: '200' } },
              ],
            },
          }
        : {},
    );
    await expect(invoke(handler, signUp({ phone_number: '+233241234567' }, 'v1'))).rejects.toThrow(
      'SMS_LIMIT_REACHED',
    );
  });

  it('ignores other trigger sources', async () => {
    const event = {
      ...signUp({ phone_number: '+447911123456' }),
      triggerSource: 'PreSignUp_ExternalProvider',
    };
    await expect(invoke(handler, event)).resolves.toBe(event);
  });
});

function today() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}
