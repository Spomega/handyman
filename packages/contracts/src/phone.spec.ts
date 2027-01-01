import { describe, expect, it } from 'vitest';
import { checkPhone, maskPhone, normalizePhone } from './phone.js';

describe('normalizePhone', () => {
  it.each([
    ['0241234567', '+233241234567'],
    ['241234567', '+233241234567'],
    ['233241234567', '+233241234567'],
    ['+233241234567', '+233241234567'],
    ['00233241234567', '+233241234567'],
    ['+233 0241234567', '+233241234567'],
    ['024 123 4567', '+233241234567'],
    ['024-123-4567', '+233241234567'],
    ['(024) 123.4567', '+233241234567'],
    ['+44 7911 123456', '+447911123456'],
  ])('turns %s into %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it('rejects letters and stray plus signs', () => {
    expect(normalizePhone('024 CALL ME')).toBeNull();
    expect(normalizePhone('02+41234567')).toBeNull();
    expect(normalizePhone('')).toBeNull();
  });
});

describe('checkPhone', () => {
  it('accepts Ghanaian mobile numbers in every form', () => {
    for (const input of ['0241234567', '241234567', '233 24 123 4567', '+233501234567']) {
      expect(checkPhone(input).ok).toBe(true);
    }
    expect(checkPhone('0551234567')).toEqual({ ok: true, phone: '+233551234567' });
  });

  it('rejects numbers that are too short or too long', () => {
    expect(checkPhone('024123456')).toEqual({ ok: false, reason: 'invalid' });
    expect(checkPhone('02412345678')).toEqual({ ok: false, reason: 'invalid' });
    expect(checkPhone('+2332412345678')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects Ghanaian landlines', () => {
    expect(checkPhone('0302123456')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('reports numbers from other countries as a country problem', () => {
    expect(checkPhone('+447911123456')).toEqual({ ok: false, reason: 'country' });
  });

  it('accepts another country once its code is allowed', () => {
    expect(checkPhone('+447911123456', ['+233', '+44'])).toEqual({
      ok: true,
      phone: '+447911123456',
    });
  });

  it('refuses Ghanaian numbers if +233 is not allowed', () => {
    expect(checkPhone('0241234567', ['+44'])).toEqual({ ok: false, reason: 'country' });
  });
});

describe('maskPhone', () => {
  it('keeps only the country code and the last four digits', () => {
    expect(maskPhone('+233241234567')).toBe('+233*****4567');
    expect(maskPhone('+2331')).toBe('****');
  });
});
