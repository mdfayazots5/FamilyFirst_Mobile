import { SecureStorageService } from '../storage/SecureStorageService';

/**
 * UX-13b (FF-172): the last answer of every screen request, kept in memory for the signed-in user so a revisit shows
 * it at once while a fresh copy loads quietly (see useApiResource). Memory only: no family data is written to the
 * phone's storage. Cleared on any successful write (a change always shows), on sign-in, on sign-out and when the
 * session expires.
 */
const store = new Map<string, unknown>();

/** "userId:familyId" of the signed-in user ("anon" before sign-in), so one account never sees another's data. */
export function cacheScope(): string {
  try {
    const user = SecureStorageService.getUser() as { id?: string; familyId?: string } | null;
    return user?.id ? `${user.id}:${user.familyId ?? ''}` : 'anon';
  } catch {
    return 'anon';
  }
}

/** Short stable hash (FNV-1a) so a request key stays small. */
export function hashText(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function getCached<T>(key: string): { data: T } | undefined {
  return store.has(key) ? { data: store.get(key) as T } : undefined;
}

export function setCached<T>(key: string, data: T): void {
  store.set(key, data);
}

export function clearResourceCache(): void {
  store.clear();
}
