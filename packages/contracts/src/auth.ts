/**
 * Version of the Terms and Privacy statement a new user accepts. Change it
 * when the text changes; the post confirmation trigger records it with the
 * time of acceptance. The real text comes from the client before go-live.
 */
export const TERMS_VERSION = 'draft-2027-01';

/**
 * Why a password breaks the users pool's policy (8 characters, a lowercase
 * letter and a number; capitals and symbols allowed but not required).
 * `no-lowercase` means the password has letters, but only capitals.
 */
export type PasswordProblem = 'too-short' | 'no-letter' | 'no-lowercase' | 'no-number';

export const PASSWORD_MIN_LENGTH = 8;

export function passwordProblem(password: string): PasswordProblem | null {
  if (password.length < PASSWORD_MIN_LENGTH) return 'too-short';
  if (!/[a-z]/.test(password)) return /[A-Z]/.test(password) ? 'no-lowercase' : 'no-letter';
  if (!/\d/.test(password)) return 'no-number';
  return null;
}

/**
 * Codes the sign-up triggers put in their error message. Cognito returns them
 * to the app as UserLambdaValidationException, with the message
 * "PreSignUp failed with error <code>.", so the app matches on the code.
 */
export const SIGN_UP_ERRORS = {
  /** The phone number's country is not allowed (yet). */
  phoneCountry: 'PHONE_COUNTRY_NOT_ALLOWED',
  /** The phone number is not a valid mobile number. */
  phoneInvalid: 'PHONE_INVALID',
  /** A code limit (per number or the daily total) has been reached. */
  smsLimit: 'SMS_LIMIT_REACHED',
  /** The app did not send the terms version the user accepted. */
  termsNotAccepted: 'TERMS_NOT_ACCEPTED',
} as const;

export type SignUpError = (typeof SIGN_UP_ERRORS)[keyof typeof SIGN_UP_ERRORS];

/** clientMetadata the app sends with signUp and confirmSignUp. */
export interface SignUpMetadata {
  termsVersion: string;
}
