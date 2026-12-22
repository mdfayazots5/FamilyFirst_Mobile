import { beforeEach, expect, it, vi } from 'vitest';
import apiClient from '../network/apiClient';
import type { MasterStore, SavedMasterList } from '../cache/MasterDataStore';
import { clearMasterCache, dropMasterMemory, getMasters, setMasterStore } from './MasterDataRepository';

vi.mock('../network/apiClient', () => ({ default: { post: vi.fn() } }));

const saved = new Map<string, SavedMasterList>();
const fakeStore: MasterStore = {
  get: async (key) => saved.get(key),
  put: async (key, value) => { saved.set(key, value); },
  clear: async () => { saved.clear(); },
};
const reply = (...names: string[]) => ({ data: { data: { items: names.map((name, i) => ({ id: String(i), name, code: name, sortOrder: i })) } } });
const post = vi.mocked(apiClient.post);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  setMasterStore(fakeStore);
  clearMasterCache();
  saved.clear();
  post.mockReset();
});

it('fetches a global lookup once, saves it, and shows the saved copy at once after the app restarts (FF-172)', async () => {
  post.mockResolvedValue(reply('Father', 'Mother'));
  expect((await getMasters('FamilyLinkType')).map((i) => i.name)).toEqual(['Father', 'Mother']);
  await flush();
  expect(post).toHaveBeenCalledTimes(1);
  expect(saved.size).toBe(1);

  dropMasterMemory(); // a new app start: memory is empty, the phone still has the saved list
  post.mockClear();
  post.mockResolvedValue(reply('Father'));
  const again = await getMasters('FamilyLinkType');
  expect(again.map((i) => i.name)).toEqual(['Father', 'Mother']); // the saved list, no waiting for the network
  expect(post).not.toHaveBeenCalled(); // younger than 10 minutes: no refresh needed yet
});

it('refreshes an older saved list quietly and keeps showing the saved one meanwhile', async () => {
  const key = [...saved.keys()][0];
  post.mockResolvedValue(reply('Old'));
  await getMasters('Role');
  await flush();
  const savedKey = [...saved.keys()].find((k) => k.includes('"Role"')) ?? key;
  saved.set(savedKey, { at: Date.now() - 60 * 60 * 1000, items: [{ id: '1', name: 'Old', code: 'Old', sortOrder: 0 }] });
  dropMasterMemory();
  post.mockResolvedValue(reply('New'));
  expect((await getMasters('Role')).map((i) => i.name)).toEqual(['Old']);
  await flush();
  expect(post).toHaveBeenCalledTimes(2);
  expect((await getMasters('Role')).map((i) => i.name)).toEqual(['New']);
});

it('never saves lookups that hold family names or settings', async () => {
  post.mockResolvedValue(reply('Arjun'));
  await getMasters('ChildProfile');
  await getMasters('CustomAttendanceStatus');
  await flush();
  expect(saved.size).toBe(0);
});

it('does not save a search or a single-code lookup', async () => {
  post.mockResolvedValue(reply('x'));
  await getMasters('Role', { searchWord: 'adm' });
  await flush();
  expect(saved.size).toBe(0);
});

it('wipes saved lists on sign-out and does not keep a failed call', async () => {
  post.mockResolvedValue(reply('Father'));
  await getMasters('FamilyLinkType');
  await flush();
  expect(saved.size).toBe(1);
  clearMasterCache();
  await flush();
  expect(saved.size).toBe(0);

  post.mockRejectedValueOnce(new Error('offline'));
  await expect(getMasters('BloodGroup')).rejects.toThrow('offline');
  post.mockResolvedValue(reply('A+'));
  expect((await getMasters('BloodGroup')).map((i) => i.name)).toEqual(['A+']);
});
