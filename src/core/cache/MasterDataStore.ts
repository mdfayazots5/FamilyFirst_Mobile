import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { MasterDataItem } from '../network/apiTypes';

/**
 * UX-13b (FF-172): dropdown lists (master data) saved on the phone, so they show at once even right after the app is
 * opened. Only global lookups are saved (see MasterDataRepository); the store never throws: if IndexedDB is not
 * available the app simply keeps lists in memory.
 */
export interface SavedMasterList {
  at: number;
  items: MasterDataItem[];
}

export interface MasterStore {
  get(key: string): Promise<SavedMasterList | undefined>;
  put(key: string, value: SavedMasterList): Promise<void>;
  clear(): Promise<void>;
}

interface MasterDatabase extends DBSchema {
  lists: { key: string; value: SavedMasterList };
}

let database: Promise<IDBPDatabase<MasterDatabase>> | undefined;

const open = () => {
  database ??= openDB<MasterDatabase>('familyfirst-masters', 1, {
    upgrade(db) {
      db.createObjectStore('lists');
    },
  }).catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
};

export const idbMasterStore: MasterStore = {
  async get(key) {
    try {
      return await (await open()).get('lists', key);
    } catch {
      return undefined;
    }
  },
  async put(key, value) {
    try {
      await (await open()).put('lists', value, key);
    } catch {
      /* memory only */
    }
  },
  async clear() {
    try {
      await (await open()).clear('lists');
    } catch {
      /* nothing saved */
    }
  },
};
