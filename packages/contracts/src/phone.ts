/** Country code for Ghana, the only one allowed at launch. */
export const GHANA_COUNTRY_CODE = '+233';

/** A Ghanaian mobile number in E.164 form: +233 followed by 2x or 5x and eight more digits. */
const GHANA_MOBILE = /^\+233[25]\d{8}$/;

/** Any E.164 number: a plus and 8 to 15 digits. */
const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * Puts a phone number typed by a user into E.164 form (+233...), without
 * checking it. Removes spaces, dashes, dots and brackets, then:
 *
 * - `0241234567` and `241234567` become `+233241234567` (Ghanaian national forms)
 * - `233241234567` and `00233241234567` become `+233241234567`
 * - `+233 024...` (with the national 0 kept) becomes `+23324...`
 * - `+44...` is kept as it is
 *
 * Returns `null` if anything other than digits (and one leading plus) is left.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s\-.()]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;

  // People often keep the national 0 after +233: +233 024 123 4567.
  if (/^(\+|00)2330\d{9}$/.test(compact)) return `+233${compact.slice(-9)}`;
  if (compact.startsWith('+')) return compact;
  if (compact.startsWith('00')) return `+${compact.slice(2)}`;
  if (compact.startsWith('233') && compact.length === 12) return `+${compact}`;
  if (compact.startsWith('0') && compact.length === 10) return `+233${compact.slice(1)}`;
  if (compact.length === 9) return `+233${compact}`;
  return `+${compact}`;
}

export type PhoneCheck =
  | { ok: true; phone: string }
  /** `invalid`: not a usable mobile number. `country`: a number from a country not allowed yet. */
  | { ok: false; reason: 'invalid' | 'country' };

/**
 * Normalises a phone number and checks it against the allowed country codes.
 * Ghanaian numbers must be mobile numbers; other allowed countries only need
 * a valid E.164 number. The app and the pre sign-up trigger both use this.
 */
export function checkPhone(
  input: string,
  allowedCountryCodes: readonly string[] = [GHANA_COUNTRY_CODE],
): PhoneCheck {
  const phone = normalizePhone(input);
  if (!phone || !E164.test(phone)) return { ok: false, reason: 'invalid' };

  if (phone.startsWith(GHANA_COUNTRY_CODE)) {
    if (!GHANA_MOBILE.test(phone)) return { ok: false, reason: 'invalid' };
    return allowedCountryCodes.includes(GHANA_COUNTRY_CODE)
      ? { ok: true, phone }
      : { ok: false, reason: 'country' };
  }

  return allowedCountryCodes.some((code) => phone.startsWith(code))
    ? { ok: true, phone }
    : { ok: false, reason: 'country' };
}

/** `+233241234567` becomes `+233*****4567`, for logs. Never log a full number. */
export function maskPhone(phone: string): string {
  return phone.length <= 8
    ? '****'
    : `${phone.slice(0, 4)}${'*'.repeat(phone.length - 8)}${phone.slice(-4)}`;
}
