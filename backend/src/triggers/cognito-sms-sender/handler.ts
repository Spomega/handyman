// Cognito custom SMS sender trigger (users pool). Cognito generates every
// code, encrypts it with our KMS key and hands it here instead of sending it
// through SNS. This function decrypts it and sends it through Arkesel.
//
// Cognito calls custom senders in the background: nothing returned or thrown
// here reaches the user, and the function has no retries (Terraform), so a
// failure never sends a code twice. Limits are checked again here because a
// resend does not pass through the pre sign-up trigger.
//
// Never log the code, the message or a full phone number.
import type { CustomSMSSenderTriggerHandler } from 'aws-lambda';
import { CommitmentPolicy, KmsKeyringNode, buildClient } from '@aws-crypto/client-node';
import { checkPhone, maskPhone } from '@handyman/contracts';
import { env, secret } from '../../lib/aws.js';
import { sendSms } from '../../lib/sms/arkesel.js';
import { takeSms } from '../../lib/sms/limits.js';
import { loadSmsSettings, testNumbersOnly } from '../../lib/sms/settings.js';

/** Written when the daily total is reached. A CloudWatch metric filter counts it and alerts staff. */
export const DAILY_LIMIT_MARKER = 'SMS_DAILY_LIMIT_REACHED';

const SENDS_CODE = new Set([
  'CustomSMSSender_SignUp',
  'CustomSMSSender_ResendCode',
  'CustomSMSSender_ForgotPassword',
  'CustomSMSSender_UpdateUserAttribute',
  'CustomSMSSender_VerifyUserAttribute',
]);

const { decrypt } = buildClient(CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT);
let keyring: KmsKeyringNode | undefined;

export const handler: CustomSMSSenderTriggerHandler = async (event) => {
  const trigger = event.triggerSource;
  const phone = event.request.userAttributes['phone_number'];
  if (!SENDS_CODE.has(trigger) || !phone || !event.request.code) {
    console.warn('SMS not sent: nothing to send', { trigger, hasPhone: Boolean(phone) });
    return;
  }
  const to = maskPhone(phone);

  const settings = await loadSmsSettings();
  const check = checkPhone(phone, settings.allowedCountryCodes);
  if (!check.ok) {
    console.warn('SMS not sent: number not allowed', { trigger, to, reason: check.reason });
    return;
  }
  if (testNumbersOnly() && !settings.testNumbers.includes(check.phone)) {
    console.info('SMS not sent: not a test number', { trigger, to });
    return;
  }

  const limit = await takeSms(check.phone, settings);
  if (limit === 'dailyTotal') {
    console.error(DAILY_LIMIT_MARKER, { trigger, dailyTotal: settings.dailyTotal });
    return;
  }
  if (limit) {
    console.warn('SMS not sent: limit reached for this number', { trigger, to, limit });
    return;
  }

  keyring ??= new KmsKeyringNode({ keyIds: [env('CODE_KEY_ARN')] });
  const { plaintext } = await decrypt(keyring, Buffer.from(event.request.code, 'base64'));
  const code = Buffer.from(plaintext).toString('utf8');

  await sendSms(
    await secret(env('SMS_API_KEY_PARAM')),
    env('SMS_SENDER_ID'),
    check.phone,
    `Your Handyman code is ${code}. Do not share it with anyone.`,
  );
  console.info('SMS sent', { trigger, to });
};
