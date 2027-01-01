import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { fakeDynamo, invoke, sent } from '../../test-support.js';
import { handler } from './handler.js';

function confirmed(triggerSource = 'PostConfirmation_ConfirmSignUp') {
  return {
    triggerSource,
    request: {
      userAttributes: { sub: 'u-1', email: 'a@example.com' },
      clientMetadata: { termsVersion: 'v1' },
    },
    response: {},
  };
}

describe('post confirmation trigger', () => {
  beforeEach(() => vi.stubEnv('TABLE_NAME', 'table'));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('creates the profile with the terms version and time', async () => {
    const spy = fakeDynamo(() => ({}));
    await invoke(handler, confirmed());
    const input = sent(spy)[0]?.input as {
      Item: Record<string, never>;
      ConditionExpression: string;
    };
    expect(unmarshall(input.Item)).toMatchObject({
      PK: 'USER#u-1',
      SK: 'PROFILE',
      email: 'a@example.com',
      termsVersion: 'v1',
      termsAcceptedAt: expect.any(String),
    });
    expect(unmarshall(input.Item)).not.toHaveProperty('phone');
    expect(input.ConditionExpression).toBe('attribute_not_exists(PK)');
  });

  it('treats an existing profile as done', async () => {
    fakeDynamo(() => {
      throw new ConditionalCheckFailedException({ message: 'exists', $metadata: {} });
    });
    await expect(invoke(handler, confirmed())).resolves.toBeDefined();
  });

  it('does nothing after a password reset', async () => {
    const send = fakeDynamo(() => ({}));
    await invoke(handler, confirmed('PostConfirmation_ConfirmForgotPassword'));
    expect(send).not.toHaveBeenCalled();
  });
});
