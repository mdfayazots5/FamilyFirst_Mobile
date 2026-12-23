import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * FF-176 N2 / UX-31: every number and PIN field must open the number keyboard. This reads the screen sources and fails
 * when an <input type="number"> or <input type="password"> has no inputMode, so a new field cannot slip back in.
 */
const root = join(__dirname, '..', '..');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : [];
  });

const inputsOf = (source: string): string[] => source.match(/<input\b[\s\S]*?\/>/g) ?? [];

describe('number keyboard on number and PIN fields (FF-176)', () => {
  const files = sourceFiles(root);

  it('finds the screens', () => expect(files.length).toBeGreaterThan(50));

  it('every <input type="number"> has an inputMode', () => {
    const missing = files.flatMap((file) =>
      inputsOf(readFileSync(file, 'utf8'))
        .filter((tag) => /type=["']number["']/.test(tag) && !/inputMode=/.test(tag))
        .map(() => file.replace(root, '')),
    );
    expect(missing).toEqual([]);
  });

  it('every password field is a PIN field with the number keyboard', () => {
    const wrong = files.flatMap((file) =>
      inputsOf(readFileSync(file, 'utf8'))
        .filter((tag) => /type=["']password["']/.test(tag) && !/inputMode=["']numeric["']/.test(tag))
        .map(() => file.replace(root, '')),
    );
    expect(wrong).toEqual([]);
  });
});
