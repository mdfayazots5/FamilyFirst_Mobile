/**
 * The one PIN rule for the whole app (FF-174): exactly 6 digits, not all the same digit, not 123456 or 654321.
 * Same rule as the API (PinValidator), so a refused PIN is caught on the phone first. The API stays the authority.
 */
export const PIN_LENGTH = 6;

const BANNED_PINS = new Set(['123456', '654321']);

/** Keeps digits only and cuts to PIN_LENGTH (for input onChange). */
export const toPinDigits = (value: string): string => value.replace(/\D/g, '').slice(0, PIN_LENGTH);

/** A readable problem with a PIN to be SET, or null when it is acceptable. Sign-in only checks the length. */
export const pinProblem = (pin: string): string | null => {
  if (pin.length !== PIN_LENGTH) return `Enter exactly ${PIN_LENGTH} digits.`;
  if (new Set(pin).size === 1) return 'Use at least two different digits (not 111111).';
  if (BANNED_PINS.has(pin)) return 'Choose a PIN that is not a plain sequence (not 123456 or 654321).';
  return null;
};
