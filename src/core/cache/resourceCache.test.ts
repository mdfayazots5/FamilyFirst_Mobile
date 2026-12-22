import { beforeEach, expect, it } from 'vitest';
import { clearResourceCache, getCached, hashText, setCached } from './resourceCache';

beforeEach(() => clearResourceCache());

it('keeps what was stored until it is cleared', () => {
  expect(getCached('a')).toBeUndefined();
  setCached('a', { rows: [1, 2] });
  expect(getCached('a')).toEqual({ data: { rows: [1, 2] } });
  clearResourceCache();
  expect(getCached('a')).toBeUndefined();
});

it('stores a null answer as an answer, not as a miss', () => {
  setCached('empty', null);
  expect(getCached('empty')).toEqual({ data: null });
});

it('hashes the same text to the same short key and different text to a different one', () => {
  expect(hashText('loader|["f1"]|msg')).toBe(hashText('loader|["f1"]|msg'));
  expect(hashText('loader|["f1"]|msg')).not.toBe(hashText('loader|["f2"]|msg'));
  expect(hashText('x').length).toBeLessThan(10);
});
