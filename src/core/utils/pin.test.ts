import { describe, expect, it } from 'vitest';
import { PIN_LENGTH, pinProblem, toPinDigits } from './pin';

describe('pin rules (FF-174)', () => {
  it('uses six digits', () => expect(PIN_LENGTH).toBe(6));

  it('keeps only digits and at most six of them', () => {
    expect(toPinDigits('12a3 4-56789')).toBe('123456');
    expect(toPinDigits('')).toBe('');
  });

  it('accepts an ordinary six-digit PIN', () => {
    expect(pinProblem('258014')).toBeNull();
    expect(pinProblem('000001')).toBeNull();
  });

  it.each(['', '2580', '2580147'])('refuses a PIN that is not six digits (%s)', (pin) => {
    expect(pinProblem(pin)).toMatch(/exactly 6 digits/i);
  });

  it.each(['111111', '000000'])('refuses all-same digits (%s)', (pin) => {
    expect(pinProblem(pin)).toMatch(/two different digits/i);
  });

  it.each(['123456', '654321'])('refuses a plain sequence (%s)', (pin) => {
    expect(pinProblem(pin)).toMatch(/plain sequence/i);
  });
});
