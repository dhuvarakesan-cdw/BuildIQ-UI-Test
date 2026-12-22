import { expect, jest, test } from '@jest/globals';
import { DEFAULT_THEME } from '../content/sampleHistory.js';
import { getWorkoutById } from '../content/workouts.js';
import { selectNextBadge } from '../domain/achievements.js';
import {
  selectActivityRange, selectDailyActivity, selectExerciseStreak, selectRingRatios,
} from '../domain/activity.js';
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

/** FEAT-005 / TASK-001 / AC-001: A manual threshold crossing persists and publishes exactly once. */
test('publishes a manual unlock only when the user reaches the threshold', () => {
  const storage = memoryStorage();
  const options = { getStorage: () => storage, now: firstDay };
  const store = createAppStore(options);
  const log = (durationMinutes) => store.dispatch({
    type: 'append-manual-activity', activity: { activityType: 'walk', durationMinutes },
  });
  const observe = jest.fn(() => ({ state: store.getState(), saved: JSON.parse(storage.read()) }));
  store.subscribe(observe);

  expect(selectNextBadge(store.getState().snapshot)).toMatchObject({ value: 0 });
  expect(log(19).ok).toBe(true);
  expect(store.getState()).toMatchObject({ snapshot: { earnedBadgeIds: [] }, freshUnlockIds: [] });
  expect(log(0).ok).toBe(false);
  expect(observe).toHaveBeenCalledTimes(1);

  expect(log(1).ok).toBe(true);
  expect(observe).toHaveBeenCalledTimes(2);
  const { state, saved } = observe.mock.results[1].value;
  expect(state.freshUnlockIds).toEqual(['active-twenty']);
  expect(saved.earnedBadgeIds).toEqual(['active-twenty']);
  expect(saved).toEqual(state.snapshot);
  expect(saved).not.toHaveProperty('freshUnlockIds');

  expect(store.dispatch({ type: 'set-theme', theme: alternateTheme }).ok).toBe(true);
  expect(store.getState().freshUnlockIds).toBe(state.freshUnlockIds);
  expect(log(1).ok).toBe(true);
  expect(store.getState()).toMatchObject({
    snapshot: { earnedBadgeIds: ['active-twenty'] }, freshUnlockIds: [],
  });
  const reopened = createAppStore(options);
  expect(reopened.getState()).toMatchObject({
    snapshot: { earnedBadgeIds: ['active-twenty'] }, freshUnlockIds: [],
  });
});

/** FEAT-005 / TASK-001 / AC-001: Guided finalization acquires only newly earned IDs in one commit. */
test('awards guided badges only when active time is committed', () => {
  const storage = memoryStorage();
  const workout = getWorkoutById('desk-reset');
  let elapsedMs = 0;
  const sessionId = 'achievement-session';
  const store = createAppStore({
    getStorage: () => storage,
    now: firstDay,
    monotonicNow: () => elapsedMs,
    createSessionId: () => sessionId,
    isHidden: () => false,
  });

  expect(store.dispatch({ type: 'append-manual-activity', activity: {
    activityType: 'walk', durationMinutes: 19,
  } }).ok).toBe(true);
  expect(store.dispatch({ type: 'start-session', workoutId: workout.id }).ok).toBe(true);
  expect(store.getState()).toMatchObject({ snapshot: { earnedBadgeIds: [] }, freshUnlockIds: [] });

  const observe = jest.fn(store.getState);
  store.subscribe(observe);
  storage.setItem.mockClear();
  elapsedMs = workout.durationMs;
  expect(store.dispatch({ type: 'tick-session', sessionId }).ok).toBe(true);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(observe).toHaveBeenCalledTimes(1);
  const published = observe.mock.results[0].value;
  expect(published.snapshot.earnedBadgeIds).toEqual(['active-twenty', 'guided-debut']);
  expect(published.freshUnlockIds).toEqual(published.snapshot.earnedBadgeIds);
  expect(JSON.parse(storage.read())).toEqual(published.snapshot);
  expect(store.dispatch({ type: 'tick-session', sessionId }).ok).toBe(false);
  expect(observe).toHaveBeenCalledTimes(1);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});

/** FEAT-001 / TASK-001 / AC-001: Publishes shared totals and valid goals without editing seed rows. */
test('logs recorded values locally and changes ring targets without replacing activity', () => {
  const date = '2024-03-01';
  const storage = memoryStorage();
  const evaluateBadges = jest.fn(() => ['first-log']);
  const store = createAppStore({ getStorage: () => storage, now: firstDay, evaluateBadges });
  const seed = store.getState().snapshot;
  const seedRows = JSON.stringify(seed.sampleRows);
  const baseline = selectDailyActivity(seed, date);
  const listener = jest.fn(() => store.getState());
  store.subscribe(listener);

  expect(store.dispatch({ type: 'append-manual-activity', activity: {
    activityType: 'walk', durationMinutes: '2', steps: '  ', activeCalories: '3',
  } })).toMatchObject({ ok: true, persistence: { status: 'saved' } });
  const [published] = listener.mock.results;
  const afterLog = published.value.snapshot;
  expect(afterLog.ledger).toHaveLength(1);
  const [entry] = afterLog.ledger;
  expect(entry).toEqual({
    id: expect.any(String), source: 'manual', date, activityType: 'walk',
    durationMs: 120_000, activeCalories: 3,
  });
  expect(evaluateBadges).toHaveBeenCalledTimes(1);
  expect(evaluateBadges).toHaveBeenCalledWith({ ledger: [entry], earnedBadgeIds: [], date });
  expect(afterLog.earnedBadgeIds).toEqual(['first-log']);
  expect(published.value.freshUnlockIds).toEqual(['first-log']);
  const totals = selectDailyActivity(afterLog, date);
  expect(totals).toEqual({
    ...baseline,
    exerciseMs: baseline.exerciseMs + 120_000,
    activeCalories: baseline.activeCalories + 3,
    entries: [entry],
  });
  expect(totals.sample).toBe(baseline.sample);

  expect(store.dispatch({ type: 'set-targets', targets: { move: '1', exercise: '1', stand: '1' } }))
    .toMatchObject({ ok: true, persistence: { status: 'saved' } });
  const afterGoals = store.getState().snapshot;
  expect(afterGoals.targets).toEqual({ move: 1, exercise: 1, stand: 1 });
  expect(afterGoals.ledger).toBe(afterLog.ledger);
  expect(afterGoals.sampleRows).toBe(seed.sampleRows);
  expect(JSON.stringify(afterGoals.sampleRows)).toBe(seedRows);
  expect(selectDailyActivity(afterGoals, date)).toEqual(totals);
  expect(selectRingRatios(totals, afterGoals.targets)).toEqual({
    move: totals.activeCalories, exercise: totals.exerciseMs / 60_000, stand: totals.standHours,
  });
  expect(selectRingRatios(totals, afterGoals.targets).exercise).toBeGreaterThan(1);
  expect(evaluateBadges).toHaveBeenCalledTimes(1);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(JSON.parse(storage.read())).toEqual(afterGoals);
});

/** FEAT-001 / TASK-001 / AC-001: Invalid fields never publish state, write, or evaluate badges. */
test('returns field errors without publishing or persisting invalid changes', () => {
  const storage = memoryStorage();
  const evaluateBadges = jest.fn();
  const store = createAppStore({ getStorage: () => storage, now: firstDay, evaluateBadges });
  const before = store.getState();
  const listener = jest.fn();
  store.subscribe(listener);

  expect(store.dispatch({ type: 'append-manual-activity', activity: {
    activityType: 'toString', durationMinutes: '', steps: '-1', activeCalories: 'Infinity',
  } })).toMatchObject({ ok: false, fieldErrors: {
    activityType: expect.any(String), durationMinutes: expect.any(String),
    steps: expect.any(String), activeCalories: expect.any(String),
  } });
  expect(store.dispatch({ type: 'set-targets', targets: { move: 0, exercise: NaN, stand: 1.5 } }))
    .toMatchObject({ ok: false, fieldErrors: {
      move: expect.any(String), exercise: expect.any(String), stand: expect.any(String),
    } });
  expect(store.dispatch({ type: 'append-manual-activity', activity: {
    activityType: 'walk', durationMinutes: Number.MAX_SAFE_INTEGER,
  } })).toMatchObject({ ok: false, fieldErrors: { durationMinutes: expect.any(String) } });
  expect(store.getState()).toBe(before);
  expect(listener).not.toHaveBeenCalled();
  expect(evaluateBadges).not.toHaveBeenCalled();
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});

/** FEAT-001 / TASK-001 / AC-001: Valid activity publishes on the new local day even if saving fails. */
test('keeps valid same-page totals when saving fails after local rollover', () => {
  const storage = memoryStorage();
  const now = jest.fn(firstDay);
  const store = createAppStore({ getStorage: () => storage, now });
  const before = store.getState().snapshot;
  now.mockImplementation(laterDay);
  storage.setItem.mockImplementationOnce(() => { throw new Error('Storage full'); });
  const listener = jest.fn(store.getState);
  store.subscribe(listener);

  expect(store.dispatch({ type: 'append-manual-activity', activity: {
    activityType: 'run', durationMinutes: 1, steps: '12', activeCalories: '0',
  } })).toMatchObject({ ok: true, persistence: { status: 'save-failed' } });
  const [{ value }] = listener.mock.results;
  expect(value.persistence.status).toBe('save-failed');
  expect(value.snapshot.sampleRows).toBe(before.sampleRows);
  expect(selectDailyActivity(value.snapshot, '2024-03-02')).toMatchObject({
    exerciseMs: 60_000, steps: 12, activeCalories: 0,
    standHours: null, heartRateBpm: null, sleepHours: null, sample: null,
    entries: [{ source: 'manual', steps: 12, activeCalories: 0 }],
  });
  expect(JSON.parse(storage.read())).toEqual(before);
});

/** FEAT-001 / TASK-001 / AC-001: Shared selectors combine sources across a local calendar range. */
test('uses positive recorded exercise from all sources for consecutive local days', () => {
  const start = '2024-03-09';
  const end = '2024-03-13';
  const fixture = {
    sampleRows: [{ date: start, source: 'sample', exerciseMs: 9 },
      { date: '2024-03-12', source: 'sample', exerciseMs: 0, steps: 30 }],
    ledger: [{ date: '2024-03-10', source: 'manual', durationMs: 11, steps: 15 },
      { date: '2024-03-11', source: 'session', durationMs: 13 }],
  };
  const days = selectActivityRange(fixture, start, end);
  expect(days.map(({ date }) => date)).toEqual([start, '2024-03-10', '2024-03-11', '2024-03-12', end]);
  expect(days.map(({ exerciseMs }) => exerciseMs)).toEqual([9, 11, 13, 0, 0]);
  expect(days[2].entries[0]).toBe(fixture.ledger[1]);
  expect(selectExerciseStreak(fixture, '2024-03-11')).toBe(3);
  expect(selectExerciseStreak(fixture, '2024-03-12', { carryYesterday: true })).toBe(3);
  expect(selectExerciseStreak(fixture, '2024-03-12', { carryYesterday: false })).toBe(0);
  expect(selectExerciseStreak(fixture, end, { carryYesterday: true })).toBe(0);
  expect(selectRingRatios(days[4], { move: 0, exercise: 1, stand: 1 }))
    .toEqual({ move: null, exercise: 0, stand: null });
});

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
