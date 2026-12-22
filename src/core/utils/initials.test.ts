import { expect, it } from 'vitest';
import { initialsOf } from './initials';

it('uses the first letter of a single name', () => {
  expect(initialsOf('Arjun')).toBe('A');
  expect(initialsOf('khajabee')).toBe('K');
});

it('uses the first letters of the first and the last word', () => {
  expect(initialsOf('Rahul Sharma')).toBe('RS');
  expect(initialsOf('Priya Kumari Sharma')).toBe('PS');
  expect(initialsOf('  anjali   verma ')).toBe('AV');
});

it('ignores the role written in brackets', () => {
  expect(initialsOf('Rahul Sharma (Family Admin)')).toBe('RS');
  expect(initialsOf('Dadi Ji (Elder)')).toBe('DJ');
  expect(initialsOf('Arjun [Child]')).toBe('A');
  expect(initialsOf('Sulthan (Parent')).toBe('S');
});

it('works with other scripts', () => {
  expect(initialsOf('राहुल शर्मा')).toBe('रश');
});

it('is never empty', () => {
  expect(initialsOf('')).toBe('U');
  expect(initialsOf(undefined)).toBe('U');
  expect(initialsOf('   ')).toBe('U');
  expect(initialsOf('(Parent)', 'Parent')).toBe('P');
  expect(initialsOf('--', 'teacher')).toBe('T');
  expect(initialsOf(null, '')).toBe('U');
});
