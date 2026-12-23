// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { applyAppearance, getAppearance, setAppearance } from './appearance';

describe('appearance', () => {
  afterEach(() => localStorage.clear());

  it('follows the phone until a choice is saved', () => {
    expect(getAppearance()).toBe('system');
    applyAppearance();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('keeps and applies the chosen theme', () => {
    setAppearance('dark');
    expect(getAppearance()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
