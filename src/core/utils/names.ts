/**
 * The seeded accounts store the role inside the name ("Arjun Sharma (Child)", "Rahul Sharma (Family Admin)").
 * The role is shown separately (badge or subtitle), so the screens must not repeat it (FF-176, UX-32).
 */
const ROLE_SUFFIX = /\s*\((?:child|elder|teacher|parent|family\s*admin|super\s*admin)\)\s*$/i;

export const stripRoleSuffix = (name: string): string => name.replace(ROLE_SUFFIX, '').trim() || name;

const NAME_KEY = /name$/i;

/** Applies stripRoleSuffix to every "...Name" text field of an API payload (recursively, in place). */
export function stripRoleSuffixDeep(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    value.forEach((item) => stripRoleSuffixDeep(item, depth + 1));
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const child = record[key];
    if (typeof child === 'string') {
      if (NAME_KEY.test(key) && ROLE_SUFFIX.test(child)) record[key] = stripRoleSuffix(child);
    } else {
      stripRoleSuffixDeep(child, depth + 1);
    }
  }
  return value;
}
