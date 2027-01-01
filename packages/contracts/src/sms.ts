import { GHANA_COUNTRY_CODE } from './phone.js';

/**
 * Settings for SMS codes. Stored as the CONFIG / sms item in the table, so
 * staff can change them without a deploy (every change is audited). Missing
 * fields fall back to each environment's defaults, then to these.
 */
export interface SmsSettings {
  /** Country codes a user may register a phone number from, for example ['+233']. */
  allowedCountryCodes: string[];
  /** Codes one number may receive in a clock hour (UTC). */
  perNumberPerHour: number;
  /** Codes one number may receive in a day (UTC). */
  perNumberPerDay: number;
  /** Codes sent in a day (UTC) across all numbers. Reaching it alerts staff. */
  dailyTotal: number;
  /** Numbers that receive SMS where only test numbers are allowed (dev). E.164. */
  testNumbers: string[];
}

export const DEFAULT_SMS_SETTINGS: Readonly<SmsSettings> = {
  allowedCountryCodes: [GHANA_COUNTRY_CODE],
  perNumberPerHour: 3,
  perNumberPerDay: 5,
  dailyTotal: 200,
  testNumbers: [],
};
