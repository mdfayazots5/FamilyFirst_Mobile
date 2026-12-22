import apiClient from '../network/apiClient';
import { MasterApiReference } from '../api/MasterApiReference';
import { ApiResponse, GetMastersResponse, MasterDataItem } from '../network/apiTypes';

/**
 * UX-13 (MOBILE_ISSUE_CATALOG): lookups were fetched again on every screen visit, adding a round trip (often to a
 * waking Render instance) before forms could render. Results are kept for the signed-in session; requests for the
 * same lookup share one call; a failed call is not kept. clearMasterCache() runs on sign-in and sign-out, so a
 * family-scoped lookup (ChildProfile, FamilyMember) never leaks across accounts.
 */
const MASTER_TTL_MS = 10 * 60 * 1000;
const masterCache = new Map<string, { at: number; items: Promise<MasterDataItem[]> }>();

export function clearMasterCache(): void {
  masterCache.clear();
}

export async function getMasters(
  masterDataCode: string,
  options?: { searchWord?: string; code?: string; pageSize?: number }
): Promise<MasterDataItem[]> {
  const key = JSON.stringify([masterDataCode, options?.searchWord ?? null, options?.code ?? null, options?.pageSize ?? 100]);
  const cached = masterCache.get(key);
  if (cached && Date.now() - cached.at < MASTER_TTL_MS) return cached.items;

  const items = fetchMasters(masterDataCode, options);
  masterCache.set(key, { at: Date.now(), items });
  items.catch(() => {
    if (masterCache.get(key)?.items === items) masterCache.delete(key);
  });
  return items;
}

async function fetchMasters(
  masterDataCode: string,
  options?: { searchWord?: string; code?: string; pageSize?: number }
): Promise<MasterDataItem[]> {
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
