import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import {
  WORLD_STORAGE_KEY, loadWorldState, saveWorldState, getWorldState, getWorldPersistenceStatus,
  hasExternalStorageMutation, onWorldSaveError, resetWorldOnly, recordCash,
} from '../docs/collab/gemini/world/src/state.js';

let store;
beforeEach(() => {
  const values = new Map();
  store = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  vi.stubGlobal('window', {localStorage:store});
  loadWorldState();
});
afterEach(() => vi.unstubAllGlobals());

test('an active checkout checks for a newer save before writing, even before storage events arrive', () => {
  const listener = vi.fn();
  const off = onWorldSaveError(listener);
  try {
    store.setItem(WORLD_STORAGE_KEY, 'newer receipt');
    recordCash(108, 'test', 'local order', 'first');
    expect(store.getItem(WORLD_STORAGE_KEY)).toBe('newer receipt');
    expect(getWorldPersistenceStatus()).toMatchObject({reason:'external_change',canSave:false});
    expect(saveWorldState()).toBe(false);
    expect(resetWorldOnly()).toBe(false);
    expect(store.getItem(WORLD_STORAGE_KEY)).toBe('newer receipt');
    expect(listener).toHaveBeenCalledTimes(1);
  } finally { off(); }
});

test('deleting a shared save does not let an old tab restore it', () => {
  expect(saveWorldState()).toBe(true);
  store.removeItem(WORLD_STORAGE_KEY);
  expect(hasExternalStorageMutation()).toBe(true);
  expect(saveWorldState()).toBe(false);
  expect(store.getItem(WORLD_STORAGE_KEY)).toBeNull();
  loadWorldState();
  expect(saveWorldState()).toBe(true);
});

test('an explicitly confirmed reset can only remove the original bytes, even in a temporary session', () => {
  store.setItem(WORLD_STORAGE_KEY, '{');
  loadWorldState();
  expect(saveWorldState()).toBe(false);
  store.setItem(WORLD_STORAGE_KEY, 'replacement');
  expect(resetWorldOnly()).toBe(false);
  expect(store.getItem(WORLD_STORAGE_KEY)).toBe('replacement');
  loadWorldState();
  expect(resetWorldOnly()).toBeTruthy();
  expect(store.getItem(WORLD_STORAGE_KEY)).toBeNull();
});

test('write failure can be retried without replaying income or erasing a live game', () => {
  store.setItem('other-game','separate');
  expect(hasExternalStorageMutation()).toBe(false);
  const put = store.setItem;
  store.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  recordCash(35,'deposit','test','one');
  expect(getWorldPersistenceStatus()).toMatchObject({lastSaveFailed:true, tempSession:false});
  store.setItem = put;
  expect(saveWorldState()).toBe(true);
  const saved = loadWorldState();
  expect(saved.gold).toBe(115);
  store.removeItem = () => { throw new DOMException('denied', 'SecurityError'); };
  expect(resetWorldOnly()).toBe(false);
  expect(getWorldState()).toBe(saved);
  expect(store.getItem('other-game')).toBe('separate');
});

test('a denied read never allows a blind write or reset after permissions change', () => {
  store.setItem(WORLD_STORAGE_KEY,'original');
  const get = store.getItem;
  store.getItem = () => { throw new DOMException('denied','SecurityError'); };
  loadWorldState();
  store.getItem = get;
  expect(saveWorldState()).toBe(false);
  expect(resetWorldOnly()).toBe(false);
  expect(store.getItem(WORLD_STORAGE_KEY)).toBe('original');
});
