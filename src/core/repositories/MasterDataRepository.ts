import apiClient from '../network/apiClient';
import { MasterApiReference } from '../api/MasterApiReference';
import { ApiResponse, GetMastersResponse, MasterDataItem } from '../network/apiTypes';
import { cacheScope } from '../cache/resourceCache';
import { idbMasterStore, type MasterStore } from '../cache/MasterDataStore';

/**
 * UX-13 / UX-13b (FF-158, FF-172): lookups used to be fetched again on every screen visit, and again after every app
 * start. Now:
 *  - a lookup fetched in the last 10 minutes is reused from memory (requests for the same lookup share one call);
 *  - a global lookup is also saved on the phone, per signed-in user. A saved copy younger than 24 hours is returned at
 *    once, even right after the app opens, and refreshed quietly in the background when it is older than 10 minutes;
 *  - a failed call is not kept, and a failed background refresh keeps the saved copy;
 *  - lookups that hold family names or settings (ChildProfile, CustomAttendanceStatus) are never saved on the phone;
 *  - clearMasterCache() wipes memory and the saved copies; it runs on sign-in and sign-out, so a family-scoped lookup
 *    never leaks across accounts.
 */
const MASTER_TTL_MS = 10 * 60 * 1000;
const SAVED_TTL_MS = 24 * 60 * 60 * 1000;

/** Global lookups (DB-seeded tblMasterData, the same for every family). [VERIFY] each stays global. */
const PERSISTABLE_CODES = new Set([
  'Role', 'TaskType', 'TaskStatus', 'CalendarEventType', 'CalendarVisibility', 'CalendarReminder', 'SafeZoneType',
  'SafetyAlertType', 'RewardType', 'RewardCategory', 'PillarTag', 'NotificationType', 'HealthRecordType',
  'FinanceCategory', 'FeedbackRating', 'FamilyLinkType', 'DocumentCategory', 'CoinTransactionType', 'ChronicCondition',
  'CampaignSchedule', 'BloodGroup', 'AttendanceStatus', 'AllergyCategory', 'AdminFamilyStatus',
]);

/** Lookups every form needs; fetched in the background after sign-in and at app start. */
export const WARM_UP_CODES = [
  'FamilyLinkType', 'Role', 'TaskType', 'TaskStatus', 'PillarTag', 'CalendarEventType', 'CalendarVisibility',
  'CalendarReminder', 'RewardCategory', 'SafeZoneType', 'BloodGroup',
] as const;

type MasterOptions = { searchWord?: string; code?: string; pageSize?: number };

const masterCache = new Map<string, { at: number; items: Promise<MasterDataItem[]> }>();
const refreshing = new Set<string>();
/** Bumped by clearMasterCache(): a call that started before a sign-out must not save its answer afterwards. */
let generation = 0;
let savedStore: MasterStore = idbMasterStore;

/** Tests replace the phone storage with an in-memory one. */
export function setMasterStore(store: MasterStore): void {
  savedStore = store;
}

/** Forget what is in memory but keep the saved copies: what a fresh app start looks like (used by tests). */
export function dropMasterMemory(): void {
  masterCache.clear();
  refreshing.clear();
}

export function clearMasterCache(): void {
  generation += 1;
  masterCache.clear();
  refreshing.clear();
  void savedStore.clear();
}

const isSavable = (masterDataCode: string, options?: MasterOptions) =>
  PERSISTABLE_CODES.has(masterDataCode) && !options?.searchWord && !options?.code;

export async function getMasters(masterDataCode: string, options?: MasterOptions): Promise<MasterDataItem[]> {
  const key = JSON.stringify([masterDataCode, options?.searchWord ?? null, options?.code ?? null, options?.pageSize ?? 100]);
  const cached = masterCache.get(key);
  if (cached && Date.now() - cached.at < MASTER_TTL_MS) return cached.items;

  const savable = isSavable(masterDataCode, options);
  const savedKey = `${cacheScope()}|${key}`;
  const startedIn = generation;
  if (savable) {
    const saved = await savedStore.get(savedKey);
    if (saved && Date.now() - saved.at < SAVED_TTL_MS) {
      masterCache.set(key, { at: saved.at, items: Promise.resolve(saved.items) });
      if (Date.now() - saved.at >= MASTER_TTL_MS) refreshInBackground(key, savedKey, masterDataCode, options);
      return saved.items;
    }
  }

  const items = fetchMasters(masterDataCode, options);
  masterCache.set(key, { at: Date.now(), items });
  items.then(
    (list) => { if (savable && startedIn === generation) void savedStore.put(savedKey, { at: Date.now(), items: list }); },
    () => { if (masterCache.get(key)?.items === items) masterCache.delete(key); },
  );
  return items;
}

/** Fetch again without blocking the caller; the saved copy stays in use until the new one arrives. */
function refreshInBackground(key: string, savedKey: string, masterDataCode: string, options?: MasterOptions): void {
  if (refreshing.has(key)) return;
  refreshing.add(key);
  fetchMasters(masterDataCode, options).then(
    (list) => {
      if (!refreshing.has(key)) return; // cleared (sign-out) while loading
      masterCache.set(key, { at: Date.now(), items: Promise.resolve(list) });
      void savedStore.put(savedKey, { at: Date.now(), items: list });
    },
    () => undefined,
  ).finally(() => refreshing.delete(key));
}

/** Fill the common lookups in the background so forms open with their dropdowns ready. Never throws. */
export function warmUpMasters(): void {
  for (const code of WARM_UP_CODES) void getMasters(code).catch(() => undefined);
}

async function fetchMasters(masterDataCode: string, options?: MasterOptions): Promise<MasterDataItem[]> {
  const response = await apiClient.post<ApiResponse<GetMastersResponse>>(
    MasterApiReference.GetMasters,
    {
      masterDataCode,
      searchWord: options?.searchWord ?? null,
      code: options?.code ?? null,
      pageSize: options?.pageSize ?? 100,
      pageNumber: 1,
      languageId: 1,
    }
  );

  return response.data.data?.items ?? [];
}
