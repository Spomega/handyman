import { describe, expect, it } from 'vitest';
import { passwordProblem } from './auth.js';

describe('passwordProblem', () => {
  it('accepts 8 characters with a lowercase letter and a number', () => {
    expect(passwordProblem('abcdefg1')).toBeNull();
    expect(passwordProblem('Abcdefg1!')).toBeNull();
  });

  it('names what is missing', () => {
    expect(passwordProblem('abc1')).toBe('too-short');
    expect(passwordProblem('12345678')).toBe('no-letter');
    expect(passwordProblem('ABCDEFG1')).toBe('no-lowercase');
    expect(passwordProblem('abcdefgh')).toBe('no-number');
  });
});
