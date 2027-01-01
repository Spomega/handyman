import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { marshall } from '@aws-sdk/util-dynamodb';
import { fakeDynamo } from '../../test-support.js';
import { clearSmsSettingsCache, loadSmsSettings } from './settings.js';

describe('loadSmsSettings', () => {
  beforeEach(() => {
    vi.stubEnv('TABLE_NAME', 'table');
    clearSmsSettingsCache();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('uses the contract defaults when nothing is set', async () => {
    fakeDynamo(() => ({}));
    expect(await loadSmsSettings()).toEqual({
      allowedCountryCodes: ['+233'],
      perNumberPerHour: 3,
      perNumberPerDay: 5,
      dailyTotal: 200,
      testNumbers: [],
    });
  });

  it('puts the CONFIG item over the environment defaults', async () => {
    vi.stubEnv('SMS_DEFAULTS', JSON.stringify({ dailyTotal: 20, perNumberPerDay: 4 }));
    fakeDynamo(() => ({
      Item: marshall({ PK: 'CONFIG', SK: 'sms', dailyTotal: 30, testNumbers: ['+233241234567'] }),
    }));
    const settings = await loadSmsSettings();
    expect(settings.dailyTotal).toBe(30);
    expect(settings.perNumberPerDay).toBe(4);
    expect(settings.testNumbers).toEqual(['+233241234567']);
  });

  it('ignores malformed fields', async () => {
    fakeDynamo(() => ({
      Item: marshall({ PK: 'CONFIG', SK: 'sms', dailyTotal: 'lots', allowedCountryCodes: [233] }),
    }));
    const settings = await loadSmsSettings();
    expect(settings.dailyTotal).toBe(200);
    expect(settings.allowedCountryCodes).toEqual(['+233']);
  });

  it('reads the table at most once a minute', async () => {
    const send = fakeDynamo(() => ({}));
    await loadSmsSettings(1_000);
    await loadSmsSettings(30_000);
    expect(send).toHaveBeenCalledTimes(1);
    await loadSmsSettings(62_000);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
