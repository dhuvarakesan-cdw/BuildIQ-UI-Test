import { expect, jest, test } from '@jest/globals';
import { DEFAULT_THEME } from '../content/sampleHistory.js';
import { createAppStore } from './appStore.js';
import { SNAPSHOT_KEY, seedSnapshot } from './snapshot.js';

const firstDay = () => new Date(2024, 2, 1, 0, 15);
const laterDay = () => new Date(2024, 2, 2, 0, 0);
const alternateTheme = DEFAULT_THEME === 'dark' ? 'light' : 'dark';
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

/**
 * TASK-001 / AC-001; FEAT-006 / TASK-003 / AC-005:
 * Seeds once, then restores saved facts and a paused checkpoint after local day rollover.
 */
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

/**
 * TASK-001 / AC-002; FEAT-006 / TASK-003 / AC-005:
 * Keeps unreadable bytes intact while accepting in-memory edits.
 */
test.each([
  ['malformed bytes', '{nope'],
  ['unsupported version', JSON.stringify({ ...seedSnapshot(firstDay()), version: 2 })],
  ['invalid ledger', JSON.stringify({ ...seedSnapshot(firstDay()), ledger: [manualEntry, manualEntry] })],
])('keeps %s byte-for-byte intact across subsequent dispatches', (label, initialBytes) => {
  const storage = memoryStorage(initialBytes);
  const store = createAppStore({ getStorage: () => storage, now: firstDay });

  expect(store.dispatch({ type: 'set-theme', theme: alternateTheme })).toMatchObject({
    ok: true, persistence: { status: 'invalid', warning: expect.any(String) },
  });
  expect(store.getState().snapshot.theme).toBe(alternateTheme);
  expect(storage.read()).toBe(initialBytes);
  expect(storage.setItem).not.toHaveBeenCalled();
});

/**
 * TASK-001 / AC-002; FEAT-006 / TASK-003 / AC-005:
 * Publishes one coherent update on quota failure and rehydrates the last successful save.
 */
test('commits session facts, badge and checkpoint clearing in memory despite quota failure', () => {
  const initial = { ...seedSnapshot(firstDay()), checkpoint };
  const initialBytes = `\n${JSON.stringify(initial)} `;
  const storage = memoryStorage(initialBytes);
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
    sessionStatus: null,
    freshUnlockIds: ['badge-1'],
    summary: { activeMs: entry.durationMs },
    persistence: { status: 'save-failed', warning: expect.any(String) },
  });
  expect(storage.read()).toBe(initialBytes);
  const reloaded = createAppStore({ getStorage: () => storage });
  expect(reloaded.getState()).toMatchObject({ snapshot: initial, sessionStatus: 'paused' });
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  expect(store.dispatch({ type: 'finalize-session' }, finalize).ok).toBe(false);
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
  expect(store.dispatch({ type: 'set-theme', theme: alternateTheme })).toEqual({
    ok: true, persistence: { status: 'saved', warning: null },
  });
  expect(listener).toHaveBeenCalledTimes(1);
  expect(JSON.parse(storage.read())).toMatchObject({ ledger: [entry], checkpoint: null });
});

/**
 * TASK-001 / AC-002; FEAT-006 / TASK-003 / AC-005:
 * Keeps the store usable when reads are blocked, without attempting a write.
 */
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

/** FEAT-006 / TASK-003 / AC-005: Keeps a missing-snapshot store usable when writes are denied. */
test('seeds and accepts edits in memory when storage is readable but not writable', () => {
  const storage = memoryStorage();
  storage.setItem.mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
  const store = createAppStore({ getStorage: () => storage, now: firstDay });
  const failure = { status: 'save-failed', warning: expect.any(String) };

  expect(store.getState()).toMatchObject({
    snapshot: { sampleAnchor: '2024-03-01', ledger: [] },
    persistence: failure,
  });
  expect(store.dispatch({ type: 'append-manual-activity', entry: manualEntry })).toEqual({
    ok: true, persistence: failure,
  });
  expect(store.getState().snapshot.ledger).toEqual([manualEntry]);
  expect(storage.setItem).toHaveBeenCalledTimes(2);
  expect(storage.read()).toBeNull();
});

/** FEAT-006 / TASK-003 / AC-005: Publishes and persists a theme change without replacing other state. */
test('publishes only the theme change and preserves unrelated state references', () => {
  const snapshot = {
    ...seedSnapshot(firstDay()),
    checkpoint,
    ledger: [manualEntry],
    targets: { move: 400, exercise: 45, stand: 8 },
    theme: 'light',
    earnedBadgeIds: ['badge-1'],
  };
  const storage = memoryStorage(JSON.stringify(snapshot));
  const store = createAppStore({ getStorage: () => storage, now: laterDay });
  store.dispatch({ type: 'fixture-ui-state' }, () => ({
    summary: { activeMs: 19_383 },
    freshUnlockIds: ['badge-1'],
  }));
  const before = store.getState();
  const listener = jest.fn(() => ({ state: store.getState(), bytes: storage.read() }));
  store.subscribe(listener);

  expect(store.dispatch({ type: 'set-theme', theme: 'dark' })).toEqual({
    ok: true, persistence: { status: 'saved', warning: null },
  });

  const after = store.getState();
  const { snapshot: beforeSnapshot, summary, freshUnlockIds } = before;
  const expected = { ...beforeSnapshot, theme: 'dark' };
  expect(after).toEqual({ ...before, snapshot: expected });
  expect(beforeSnapshot.theme).toBe('light');
  expect(after.summary).toBe(summary);
  expect(after.freshUnlockIds).toBe(freshUnlockIds);
  const retainedFields = ['sampleRows', 'ledger', 'targets', 'earnedBadgeIds', 'checkpoint'];
  retainedFields.forEach((field) => expect(after.snapshot[field]).toBe(beforeSnapshot[field]));
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(listener).toHaveBeenCalledTimes(1);
  const published = listener.mock.results[0].value;
  expect(published.state).toBe(after);
  expect(JSON.parse(published.bytes)).toEqual(expected);
});
