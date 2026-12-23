import { describe, expect, it } from 'vitest';
import { stripRoleSuffix, stripRoleSuffixDeep } from './names';

describe('role suffix in names (FF-176)', () => {
  it.each([
    ['Arjun Sharma (Child)', 'Arjun Sharma'],
    ['Dadi Ji (Elder)', 'Dadi Ji'],
    ['Anjali Verma (Teacher)', 'Anjali Verma'],
    ['Priya Sharma (Parent)', 'Priya Sharma'],
    ['Rahul Sharma (Family Admin)', 'Rahul Sharma'],
    ['Khajabee', 'Khajabee'],
    ['Maths (Advanced)', 'Maths (Advanced)'],
  ])('%s -> %s', (input, expected) => expect(stripRoleSuffix(input)).toBe(expected));

  it('cleans every ...Name field of a payload and leaves other text alone', () => {
    const payload = {
      data: {
        fullName: 'Arjun Sharma (Child)',
        items: [{ childName: 'Arjun Sharma (Child)', teacherName: 'Anjali Verma (Teacher)', title: 'Homework (Child)' }],
      },
    };
    stripRoleSuffixDeep(payload);
    expect(payload.data.fullName).toBe('Arjun Sharma');
    expect(payload.data.items[0]).toEqual({ childName: 'Arjun Sharma', teacherName: 'Anjali Verma', title: 'Homework (Child)' });
  });
});
