import { expect, it } from 'vitest';
import { mapEventType } from './repositories/CalendarRepository';

it('"Other" is its own event type, not Family Travel, so only one Type chip is selected (FF-176 B3)', () => {
  expect(mapEventType('Other')).toBe('Other');
  expect(mapEventType(8)).toBe('Other');
  expect(mapEventType('FamilyTravel')).toBe('FamilyTravel');
  expect(mapEventType(7)).toBe('FamilyTravel');
  expect(mapEventType('Other')).not.toBe(mapEventType('FamilyTravel'));
});
