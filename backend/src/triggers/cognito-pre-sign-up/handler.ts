// Cognito pre sign-up trigger (users pool). Runs before Cognito creates the
// user, and before any code is sent, so it is where sign-up is refused:
// - the user must have accepted the terms (the app sends the version)
// - a phone number must be from an allowed country (the app checks too, but
//   the backend must not rely on it)
// - a phone number that has reached a code limit is refused now, because a
//   refusal in the SMS sender never reaches the user
// Throwing an error makes Cognito return UserLambdaValidationException, with
// the error's message (a code from SIGN_UP_ERRORS) to the app.
import type { PreSignUpTriggerHandler } from 'aws-lambda';
import { SIGN_UP_ERRORS, checkPhone, maskPhone } from '@handyman/contracts';
import { reachedLimit } from '../../lib/sms/limits.js';
import { loadSmsSettings } from '../../lib/sms/settings.js';

export const handler: PreSignUpTriggerHandler = async (event) => {
  // Social sign-in (HAN-15) and admin-created users are not checked here.
  if (event.triggerSource !== 'PreSignUp_SignUp') return event;

  const terms = event.request.clientMetadata?.['termsVersion'];
  if (!terms || terms.length > 40) throw new Error(SIGN_UP_ERRORS.termsNotAccepted);

  const phone = event.request.userAttributes['phone_number'];
  if (!phone) return event;

  const settings = await loadSmsSettings();
  const check = checkPhone(phone, settings.allowedCountryCodes);
  if (!check.ok) {
    console.info('Sign-up refused', { reason: check.reason, to: maskPhone(phone) });
    throw new Error(
      check.reason === 'country' ? SIGN_UP_ERRORS.phoneCountry : SIGN_UP_ERRORS.phoneInvalid,
    );
  }
  // Cognito keeps the number exactly as sent, so the app must send it normalised.
  if (check.phone !== phone) throw new Error(SIGN_UP_ERRORS.phoneInvalid);

  const limit = await reachedLimit(phone, settings);
  if (limit) {
    console.warn('Sign-up refused: SMS limit reached', { limit, to: maskPhone(phone) });
    throw new Error(SIGN_UP_ERRORS.smsLimit);
  }

  return event;
};
