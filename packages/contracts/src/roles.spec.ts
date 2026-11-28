import { describe, expect, it } from 'vitest';
import { isRole } from './roles.js';

describe('isRole', () => {
  it('accepts the three Cognito groups', () => {
    expect(isRole('client')).toBe(true);
    expect(isRole('professional')).toBe(true);
    expect(isRole('admin')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isRole('staff')).toBe(false);
    expect(isRole(undefined)).toBe(false);
    expect(isRole(42)).toBe(false);
  });
});
