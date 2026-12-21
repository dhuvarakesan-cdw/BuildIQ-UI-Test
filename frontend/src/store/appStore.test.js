import { expect, jest, test } from '@jest/globals';
import { createAppStore } from './appStore.js';
import { SNAPSHOT_KEY, seedSnapshot } from './snapshot.js';

const firstDay = () => new Date(2024, 2, 1, 0, 15);
const laterDay = () => new Date(2025, 8, 10, 23, 45);
const checkpoint = {
  sessionId: 'session-1', workoutId: 'workout-1', exerciseIndex: 2,
  remainingMs: 7234, activeMs: 19501,
};
const manualEntry = {
  id: 'manual-1', source: 'manual', date: '2024-03-01', activityType: 'walk', durationMs: 30_000,
};

function memoryStorage(initialBytes = null) {
  let bytes = initialBytes;
  return {
    getItem: jest.fn(() => bytes),
    setItem: jest.fn((key, value) => { bytes = value; }),
    read: () => bytes,
  };
}

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-001 / AC-001: Seeds once, then restores dates and facts. */
test('seeds missing storage once and restores saved data without shifting sample dates', () => {
  const storage = memoryStorage();
  const store = createAppStore({ getStorage: () => storage, now: firstDay });
  const seed = store.getState().snapshot;
  expect(seed.sampleAnchor).toBe('2024-03-01');
  expect(seed.sampleRows[1]).toMatchObject({ date: '2024-02-29', source: 'sample' });
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(storage.setItem).toHaveBeenCalledWith(SNAPSHOT_KEY, JSON.stringify(seed));

  expect(store.dispatch({ type: 'fixture-change' }, ({ snapshot }) => ({
    sessionStatus: 'running',
    snapshot: {
      ...snapshot,
      checkpoint,
      ledger: [manualEntry],
      targets: { move: 400, exercise: 45, stand: 8 },
      theme: 'dark',
      earnedBadgeIds: ['badge-1'],
    },
    freshUnlockIds: ['badge-1'],
    summary: { activeMs: 19383 },
  })).ok).toBe(true);
  const saved = JSON.parse(storage.read());
  const now = jest.fn(laterDay);
  const reloaded = createAppStore({ getStorage: () => storage, now });
  expect(now).not.toHaveBeenCalled();
  expect(saved).toEqual(store.getState().snapshot);
  expect(saved.sampleRows).toEqual(seed.sampleRows);
  expect(reloaded.getState()).toEqual({
    snapshot: saved,
    sessionStatus: 'paused',
    freshUnlockIds: [],
    summary: null,
    persistence: { status: 'saved', warning: null },
  });
  expect(storage.setItem).toHaveBeenCalledTimes(2);
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-001 / AC-002: Protects unreadable snapshot bytes. */
test.each([
  ['malformed bytes', '{nope'],
  ['unsupported version', JSON.stringify({ ...seedSnapshot(firstDay()), version: 2 })],
  ['invalid ledger', JSON.stringify({ ...seedSnapshot(firstDay()), ledger: [manualEntry, manualEntry] })],
])('keeps %s byte-for-byte intact across subsequent dispatches', (label, initialBytes) => {
  const storage = memoryStorage(initialBytes);
  const store = createAppStore({ getStorage: () => storage, now: firstDay });

  expect(store.dispatch({ type: 'set-theme', theme: 'dark' })).toMatchObject({
    ok: true, persistence: { status: 'invalid', warning: expect.any(String) },
  });
  expect(store.getState().snapshot.theme).toBe('dark');
  expect(storage.read()).toBe(initialBytes);
  expect(storage.setItem).not.toHaveBeenCalled();
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-001 / AC-002: Publishes one coherent failed-save update. */
test('commits session facts, badge and checkpoint clearing in memory despite quota failure', () => {
  const initial = { ...seedSnapshot(firstDay()), checkpoint };
  const storage = memoryStorage(JSON.stringify(initial));
  storage.setItem.mockImplementationOnce(() => { throw new DOMException('Full', 'QuotaExceededError'); });
  const store = createAppStore({ getStorage: () => storage });
  const listener = jest.fn(() => store.getState());
  const unsubscribe = store.subscribe(listener);
  const entry = {
    id: 'entry-1', source: 'session', sessionId: checkpoint.sessionId, workoutId: checkpoint.workoutId,
    date: '2024-03-01', durationMs: checkpoint.activeMs,
  };
  const finalize = ({ snapshot }) => ({
    snapshot: { ...snapshot, ledger: [...snapshot.ledger, entry], checkpoint: null,
      earnedBadgeIds: ['badge-1'] },
    sessionStatus: null,
    freshUnlockIds: ['badge-1'],
    summary: { activeMs: entry.durationMs },
  });

  expect(store.dispatch({ type: 'finalize-session' }, finalize)).toMatchObject({
    ok: true, persistence: { status: 'save-failed', warning: expect.any(String) },
  });
  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener.mock.results[0].value).toMatchObject({
    snapshot: { ledger: [entry], checkpoint: null, earnedBadgeIds: ['badge-1'] },
    freshUnlockIds: ['badge-1'],
    summary: { activeMs: entry.durationMs },
  });
  const reloaded = createAppStore({ getStorage: () => storage });
  expect(reloaded.getState()).toMatchObject({ snapshot: initial, sessionStatus: 'paused' });
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  expect(store.dispatch({ type: 'finalize-session' }, finalize).ok).toBe(false);
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
  expect(store.dispatch({ type: 'set-theme', theme: 'dark' })).toEqual({
    ok: true, persistence: { status: 'saved', warning: null },
  });
  expect(listener).toHaveBeenCalledTimes(1);
  expect(JSON.parse(storage.read())).toMatchObject({ ledger: [entry], checkpoint: null });
});

/** 963bd53e231f49a7a0ede8ddaeb8c47a / TASK-001 / AC-002: Preserves usability when reads are blocked. */
test('does not risk replacing unknown contents when storage cannot be read', () => {
  const storage = memoryStorage('unknown');
  storage.getItem.mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
  const store = createAppStore({ getStorage: () => storage, now: firstDay });

  expect(store.dispatch({ type: 'append-manual-activity', entry: manualEntry })).toMatchObject({
    ok: true, persistence: { status: 'unavailable', warning: expect.any(String) },
  });
  expect(store.getState().snapshot.ledger).toEqual([manualEntry]);
  expect(storage.setItem).not.toHaveBeenCalled();
});
