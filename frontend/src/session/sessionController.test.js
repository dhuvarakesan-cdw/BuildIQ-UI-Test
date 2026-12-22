import { expect, jest, test } from '@jest/globals';
import { getWorkoutById } from '../content/workouts.js';
import { selectDailyActivity } from '../domain/activity.js';
import { createAppStore } from '../store/appStore.js';
import { seedSnapshot } from '../store/snapshot.js';
import { connectSessionController } from './sessionController.js';

const workout = getWorkoutById('desk-reset');
const [first, second, third] = workout.exercises;
const sessionId = 'guided-1';
const firstDay = () => new Date(2026, 0, 2, 23, 59);

function setup({ initialCheckpoint = null, evaluateBadges } = {}) {
  let bytes = JSON.stringify({ ...seedSnapshot(firstDay()), checkpoint: initialCheckpoint });
  let elapsed = 0;
  let localTime = firstDay();
  const storage = {
    getItem: () => bytes,
    setItem: jest.fn((key, value) => { bytes = value; }),
  };
  const options = {
    getStorage: () => storage,
    monotonicNow: () => elapsed,
    now: () => localTime,
    createSessionId: () => sessionId,
    isHidden: () => false,
    evaluateBadges,
  };
  const store = createAppStore(options);
  return {
    store,
    storage,
    options,
    start: (workoutId = workout.id) => store.dispatch({ type: 'start-session', workoutId }),
    act: (type, fields) => store.dispatch({ type, sessionId, ...fields }),
    advance: (durationMs) => { elapsed += durationMs; },
    midnight: () => {
      localTime = new Date('2026-01-03T00:00:00+01:00');
      jest.spyOn(localTime, 'getFullYear').mockReturnValue(2026);
      jest.spyOn(localTime, 'getMonth').mockReturnValue(0);
      jest.spyOn(localTime, 'getDate').mockReturnValue(3);
    },
    saved: () => JSON.parse(bytes),
  };
}

/** FEAT-003 / TASK-001 / AC-001: Validates catalog and action identity without replacing recovery. */
test('starts once and keeps the original session when another workout is requested', () => {
  const { store, storage, start, act } = setup();

  expect(start('missing').ok).toBe(false);
  expect(start().ok).toBe(true);
  const started = store.getState();
  expect(started).toMatchObject({ sessionStatus: 'running', snapshot: { checkpoint: {
    sessionId, workoutId: workout.id, exerciseIndex: 0, remainingMs: first.durationMs, activeMs: 0,
  } } });
  expect(start('hip-flow').ok).toBe(true);
  expect(act('pause-session', { sessionId: 'old-session' }).ok).toBe(false);
  expect(act('skip-exercise').error).toBe('stale-session');
  expect(act('skip-exercise', { exerciseIndex: 1 }).ok).toBe(false);
  expect(act('discard-invalid-checkpoint').error).toBe('recoverable-checkpoint');
  expect(store.getState()).toBe(started);
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  const invalid = setup({ initialCheckpoint: { ...started.snapshot.checkpoint, exerciseIndex: 99 } });
  expect(invalid.act('resume-session').error).toBe('invalid-checkpoint');
  expect(invalid.storage.setItem).not.toHaveBeenCalled();
});

/** FEAT-003 / TASK-001 / AC-001: Checkpoints display changes, advances by elapsed time and caps completion. */
/** FEAT-003 / TASK-003 / AC-003: Caps delayed active time, uses local midnight, and rejects duplicate IDs after reload. */
test('settles delayed callbacks across exercises and finalizes in one update', () => {
  const evaluateBadges = jest.fn(() => ['first-guided']);
  const { store, storage, options, start, act, advance, midnight, saved } = setup({ evaluateBadges });
  start();
  advance(200);
  expect(act('tick-session', { exerciseIndex: 0 }).ok).toBe(true);
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  advance(first.durationMs + second.durationMs + 1_250 - 200);
  expect(act('tick-session', { exerciseIndex: 0 }).ok).toBe(true);
  expect(saved().checkpoint).toMatchObject({
    exerciseIndex: 2, remainingMs: third.durationMs - 1_250,
    activeMs: first.durationMs + second.durationMs + 1_250,
  });
  expect(act('tick-session', { exerciseIndex: 0 }).error).toBe('stale-session');
  expect(act('tick-session', { exerciseIndex: 2 }).ok).toBe(true);
  expect(storage.setItem).toHaveBeenCalledTimes(2);

  const publish = jest.fn(() => ({ state: store.getState(), saved: saved() }));
  store.subscribe(publish);
  storage.setItem.mockClear();
  midnight();
  advance(third.durationMs * 2);
  expect(act('tick-session').ok).toBe(true);

  const entry = {
    id: `session:${sessionId}`, sessionId, workoutId: workout.id, date: '2026-01-03',
    source: 'session', durationMs: workout.durationMs,
  };
  expect(evaluateBadges).toHaveBeenCalledTimes(1);
  expect(evaluateBadges).toHaveBeenCalledWith({ ledger: [entry], earnedBadgeIds: [], date: entry.date });
  expect(publish).toHaveBeenCalledTimes(1);
  const published = publish.mock.results[0].value;
  expect(published.saved).toEqual(published.state.snapshot);
  expect(published.saved.ledger).toEqual([entry]);
  expect(published.saved).toMatchObject({ checkpoint: null, earnedBadgeIds: ['first-guided'] });
  expect(published.saved).not.toHaveProperty('summary');
  expect(published.state).toMatchObject({
    sessionStatus: null, freshUnlockIds: ['first-guided'],
    summary: { outcome: 'completed', activeMs: workout.durationMs },
  });
  expect(act('finalize-session').ok).toBe(false);
  expect(act('tick-session').ok).toBe(false);
  const reopened = createAppStore(options);
  expect(reopened.dispatch({ type: 'start-session', workoutId: workout.id }).error)
    .toBe('reused-session-id');
  expect(reopened.dispatch({ type: 'finalize-session', sessionId }).error).toBe('stale-session');
  expect(reopened.getState()).toMatchObject({
    snapshot: { checkpoint: null, ledger: [entry] }, summary: null,
  });
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(publish).toHaveBeenCalledTimes(1);
});

/** FEAT-003 / TASK-001 / AC-001: Settles pause/skip/confirmation and resumes only when appropriate. */
/** FEAT-003 / TASK-003 / AC-003: Only active time across playback and restore reaches the ledger. */
test('excludes paused, skipped, and dialog time; cancel after hiding stays paused', () => {
  const { store, options, storage, start, act, advance, saved } = setup();
  start();
  advance(250);
  act('pause-session');
  expect(act('pause-session').error).toBe('invalid-transition');
  expect(saved().checkpoint).toMatchObject({ activeMs: 250, remainingMs: first.durationMs - 250 });
  advance(90_000);
  expect(act('skip-exercise', { exerciseIndex: 0 }).ok).toBe(true);
  expect(act('skip-exercise', { exerciseIndex: 0 }).error).toBe('stale-session');
  expect(saved().checkpoint).toMatchObject({
    exerciseIndex: 1, activeMs: 250, remainingMs: second.durationMs,
  });
  act('open-end-confirmation');
  act('cancel-end-confirmation');
  expect(act('cancel-end-confirmation').error).toBe('invalid-transition');
  expect(store.getState().sessionStatus).toBe('paused');

  act('resume-session');
  expect(act('resume-session').error).toBe('invalid-transition');
  advance(175);
  act('open-end-confirmation');
  advance(90_000);
  act('cancel-end-confirmation');
  expect(store.getState().sessionStatus).toBe('running');
  advance(75);
  act('open-end-confirmation');
  const writes = storage.setItem.mock.calls.length;
  act('hide-session');
  expect(storage.setItem).toHaveBeenCalledTimes(writes + 1);
  act('cancel-end-confirmation');
  expect(store.getState().sessionStatus).toBe('paused');
  expect(saved().checkpoint).toMatchObject({ activeMs: 500, remainingMs: second.durationMs - 250 });

  advance(600_000);
  const restored = createAppStore(options);
  expect(restored.getState()).toMatchObject({ sessionStatus: 'paused', snapshot: saved() });
  restored.dispatch({ type: 'resume-session', sessionId });
  advance(500);
  restored.dispatch({ type: 'hide-session', sessionId });
  expect(restored.getState().sessionStatus).toBe('paused');
  expect(saved().checkpoint).toMatchObject({ activeMs: 1_000, remainingMs: second.durationMs - 750 });
  expect(restored.dispatch({ type: 'open-end-confirmation', sessionId }).ok).toBe(true);
  expect(restored.dispatch({ type: 'finalize-session', sessionId }).ok).toBe(true);
  expect(saved()).toMatchObject({ checkpoint: null, ledger: [{
    id: `session:${sessionId}`, sessionId, date: '2026-01-02', durationMs: 1_000,
  }] });
});

/** FEAT-003 / TASK-001 / AC-001: Preserves fractional active time after a saved pause and reload. */
test('logs sub-millisecond work when a restored session ends without resuming', () => {
  const { options, start, act, advance, saved } = setup();
  start();
  advance(0.5);
  expect(act('pause-session').persistence.status).toBe('saved');
  expect(saved().checkpoint).toMatchObject({ activeMs: 0.5, remainingMs: first.durationMs - 0.5 });

  const restored = createAppStore(options);
  expect(restored.getState().sessionStatus).toBe('paused');
  expect(restored.dispatch({ type: 'open-end-confirmation', sessionId }).ok).toBe(true);
  expect(restored.dispatch({ type: 'finalize-session', sessionId }).ok).toBe(true);
  expect(saved()).toMatchObject({ checkpoint: null, ledger: [{ sessionId, durationMs: 1 }] });
});

/** FEAT-003 / TASK-001 / AC-001: Reports failed durability without splitting or replaying final facts. */
/** FEAT-003 / TASK-003 / AC-003: A failed final write retains the older checkpoint, not a partial ledger. */
test('keeps a positive sub-millisecond early end in memory even when storage rejects finalization', () => {
  const { store, options, storage, start, act, advance, saved } = setup();
  start();
  advance(0.25);
  act('open-end-confirmation');
  const before = saved();
  storage.setItem.mockImplementationOnce(() => { throw new Error('Storage full'); });
  storage.setItem.mockClear();

  expect(act('finalize-session')).toMatchObject({ ok: true, persistence: { status: 'save-failed' } });
  expect(store.getState()).toMatchObject({
    snapshot: { checkpoint: null, ledger: [{ sessionId, durationMs: 1 }] },
    summary: { outcome: 'ended', activeMs: 1 },
  });
  expect(act('finalize-session').ok).toBe(false);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(saved()).toEqual(before);
  expect(createAppStore(options).getState()).toMatchObject({
    snapshot: before, sessionStatus: 'paused', summary: null,
  });
});

/** FEAT-003 / TASK-003 / AC-003: A failed checkpoint does not make unsaved time durable. */
test('restores the last successful checkpoint and logs only recovered and resumed time', () => {
  const { store, options, storage, start, act, advance, saved } = setup();
  expect(start().ok).toBe(true);
  advance(1_250);
  expect(act('tick-session').persistence.status).toBe('saved');
  const durable = saved();

  advance(500);
  storage.setItem.mockImplementationOnce(() => { throw new Error('Storage full'); });
  expect(act('pause-session')).toMatchObject({ ok: true, persistence: { status: 'save-failed' } });
  expect(store.getState()).toMatchObject({
    sessionStatus: 'paused', snapshot: { checkpoint: { activeMs: 1_750 }, ledger: [] },
  });
  expect(saved()).toEqual(durable);

  advance(600_000);
  const reopened = createAppStore(options);
  expect(reopened.getState()).toMatchObject({ sessionStatus: 'paused', snapshot: durable });
  expect(reopened.dispatch({ type: 'resume-session', sessionId }).ok).toBe(true);
  advance(250);
  expect(reopened.dispatch({ type: 'open-end-confirmation', sessionId }).ok).toBe(true);
  expect(reopened.dispatch({ type: 'finalize-session', sessionId })).toMatchObject({
    ok: true, persistence: { status: 'saved' },
  });
  expect(saved()).toMatchObject({ checkpoint: null, ledger: [{
    sessionId, date: '2026-01-02', durationMs: 1_500,
  }] });
});

/** FEAT-003 / TASK-003 / AC-003: Early end adds exact exercise time without changing other daily totals. */
test('keeps manual activity and non-exercise totals unchanged when adding a session', () => {
  const { store, start, act, advance, saved } = setup();
  const date = '2026-01-02';
  expect(store.dispatch({
    type: 'append-manual-activity',
    activity: { activityType: 'walk', durationMinutes: 5, steps: 420, activeCalories: 28 },
  }).ok).toBe(true);
  const { exerciseMs, entries, ...otherTotals } = selectDailyActivity(saved(), date);

  expect(start().ok).toBe(true);
  advance(1_375);
  expect(act('open-end-confirmation').ok).toBe(true);
  advance(8_000);
  expect(act('finalize-session').ok).toBe(true);

  const sessionEntry = {
    id: `session:${sessionId}`, sessionId, workoutId: workout.id, date,
    source: 'session', durationMs: 1_375,
  };
  expect(saved().ledger).toEqual([...entries, sessionEntry]);
  expect(selectDailyActivity(store.getState().snapshot, date)).toEqual({
    ...otherTotals, exerciseMs: exerciseMs + 1_375, entries: [...entries, sessionEntry],
  });
});

/** FEAT-003 / TASK-001 / AC-001: Completes zero-time sessions without posting any activity. */
test('clears a zero-time session and rejects reuse of its ID in the same page', () => {
  const { store, start, act } = setup();
  start();
  act('open-end-confirmation');
  expect(act('finalize-session').ok).toBe(true);
  expect(store.getState()).toMatchObject({
    snapshot: { checkpoint: null, ledger: [] }, summary: { outcome: 'ended', activeMs: 0 },
  });
  expect(start().ok).toBe(false);
});

/** FEAT-003 / TASK-001 / AC-001: Routes both Start requests to the active session and pauses on hide. */
test('connects the shared Start event, schedules the countdown, and pauses on browser hide', () => {
  const { store, options, advance } = setup();
  const browserWindow = new EventTarget();
  browserWindow.setTimeout = jest.fn(() => 1);
  browserWindow.clearTimeout = jest.fn();
  const browserDocument = new EventTarget();
  const disconnect = connectSessionController(store, {
    browserWindow, browserDocument, monotonicNow: options.monotonicNow,
  });
  const accept = jest.fn();
  [workout.id, 'hip-flow'].forEach((workoutId) => {
    browserWindow.dispatchEvent(new CustomEvent('pulse:workout-start', { detail: { workoutId, accept } }));
  });
  expect(accept).toHaveBeenCalledTimes(2);
  expect(browserWindow.setTimeout).toHaveBeenCalledWith(expect.any(Function), 1_000);
  advance(1_250);
  browserWindow.setTimeout.mock.calls[0][0]();
  expect(store.getState().snapshot.checkpoint.activeMs).toBe(1_250);
  advance(250);
  browserDocument.hidden = true;
  browserDocument.dispatchEvent(new Event('visibilitychange'));
  expect(store.getState()).toMatchObject({ sessionStatus: 'paused', snapshot: { checkpoint: {
    workoutId: workout.id, activeMs: 1_500,
  } } });
  disconnect();
});
