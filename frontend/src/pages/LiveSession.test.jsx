import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { workoutCatalog } from '../content/workouts.js';
import { activeDuration, countdown } from '../formats.js';
import { createAppStore } from '../store/appStore.js';

const [workout] = workoutCatalog;
const [first, second] = workout.exercises;
const dialogPrototype = HTMLDialogElement.prototype;
const needsDialogShim = typeof dialogPrototype.showModal !== 'function';
let container;
let root;
let elapsedMs;
let savedSnapshot;

function makeStore() {
  return createAppStore({
    getStorage: () => ({
      getItem: () => savedSnapshot,
      setItem: (key, snapshot) => { savedSnapshot = snapshot; },
    }),
    monotonicNow: () => elapsedMs,
    now: () => new Date(2026, 0, 2, 12),
    createSessionId: () => 'test-session',
    isHidden: () => false,
  });
}

function findButton(label, scope = container) {
  return Array.from(scope.querySelectorAll('button')).find((button) => (
    (button.getAttribute('aria-label') ?? button.textContent.trim()) === label
  ));
}

async function click(label, scope) {
  const button = findButton(label, scope);
  await act(() => {
    button.focus();
    button.click();
  });
}

async function render(store) {
  await act(() => root.render(<StrictMode><App store={store} /></StrictMode>));
}

async function routeTo(path) {
  await act(() => {
    window.history.replaceState(null, '', path);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  elapsedMs = 0;
  savedSnapshot = null;
  window.history.replaceState(null, '', '#/live-session');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  if (needsDialogShim) {
    dialogPrototype.showModal = function showModal() { this.open = true; };
    dialogPrototype.close = function close() { this.open = false; };
  }
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  if (needsDialogShim) {
    delete dialogPrototype.showModal;
    delete dialogPrototype.close;
  }
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

/** 1fb325829d81470696a15aca20266e31 / TASK-002 / AC-002: Starts from the empty route and operates timer controls. */
test('shows the empty screen, then routes and focuses Live Session from Workout Details', async () => {
  const store = makeStore();
  await render(store);
  expect(container.querySelector('main h2').textContent).toBe('No workout in progress');
  await click('Browse workouts');
  expect(window.location.hash).toBe('#/workouts');
  await routeTo('#/workouts');
  const trigger = container.querySelector(`button[aria-describedby="workout-title-${workout.id}"]`);
  await act(() => trigger.click());
  await click('Start', container.querySelector('dialog[open]'));
  expect(window.location.hash).toBe('#/live-session');
  await routeTo('#/live-session');
  expect(document.activeElement).toBe(container.querySelector('main h1'));
  expect(container.querySelector('.exercise-copy h2').textContent).toBe(first.name);
  expect(container.querySelector('.exercise-copy').textContent).toContain(`Up next: ${second.name}`);
  expect(container.querySelector('.ring-num').textContent).toBe(countdown(first.durationMs));

  elapsedMs = 1_000;
  await click('Pause');
  expect(container.querySelector('.tag[role="status"]').textContent).toBe('Paused');
  expect(container.querySelector('.ring-num').textContent).toBe(countdown(first.durationMs - 1_000));
  const checkpoint = store.getState().snapshot.checkpoint;
  await click('Dark theme');
  expect(store.getState().snapshot.checkpoint).toEqual(checkpoint);
  await click('Skip');
  expect(container.querySelector('.exercise-copy h2').textContent).toBe(second.name);
  expect(container.querySelector('progress[aria-label="Workout sequence progress"]').value)
    .toBeGreaterThan(0);
  await click('Resume');
  expect(container.querySelector('.tag[role="status"]').textContent).toBe('In progress');
});

/** 1fb325829d81470696a15aca20266e31 / TASK-002 / AC-002: Restores paused, dismisses without logging, and confirms an early end. */
/** FEAT-003 / TASK-003 / AC-003: Positive early-end feedback agrees with the recorded duration and date. */
test('restores a checkpoint and only records activity after confirmation', async () => {
  const previousStore = makeStore();
  previousStore.dispatch({ type: 'start-session', workoutId: workout.id });
  elapsedMs = 250;
  previousStore.dispatch({ type: 'pause-session', sessionId: 'test-session' });
  elapsedMs = 10_000;
  const store = makeStore();
  await render(store);
  expect(container.querySelector('.notice').textContent).toContain('Session restored');
  expect(findButton('Resume')).toBeDefined();
  const end = findButton('End');

  for (const dismiss of ['Cancel', 'Close dialog', 'Escape']) {
    await click('End');
    const dialog = container.querySelector('dialog[open]');
    expect(dialog.querySelector('h2').textContent).toBe('Confirm Ending a Session');
    expect(Array.from(dialog.querySelectorAll('footer button'), (button) => button.textContent))
      .toEqual(['Cancel', 'End session']);
    if (dismiss === 'Escape') {
      await act(() => { dialog.dispatchEvent(new Event('cancel', { cancelable: true })); });
    } else {
      await click(dismiss, dialog);
    }
    expect(container.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(end);
    expect(store.getState().snapshot.ledger).toEqual([]);
    expect(findButton('Resume')).toBeDefined();
  }

  await click('End');
  await click('End session', container.querySelector('dialog[open]'));
  expect(container.querySelector('.summary h2').textContent).toBe('Session ended early');
  expect(container.querySelector('.summary .metric-number').textContent).toBe(activeDuration(250));
  expect(container.querySelector('.summary .card-body').textContent)
    .toBe('Active exercise added to your activity.');
  expect(container.querySelector('.burst')).toBeNull();
  expect(store.getState().snapshot.checkpoint).toBeNull();
  expect(JSON.parse(savedSnapshot).ledger).toMatchObject([{
    date: '2026-01-02', durationMs: 250, source: 'session',
  }]);
});

/** FEAT-003 / TASK-003 / AC-003: Hiding during confirmation prevents background time from being logged. */
test('keeps playback paused after hiding with the end dialog open', async () => {
  const store = makeStore();
  store.dispatch({ type: 'start-session', workoutId: workout.id });
  await render(store);
  elapsedMs = 450;
  await click('End');

  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  try {
    elapsedMs = 5_450;
    await act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  } finally {
    hidden.mockRestore();
  }
  expect(container.querySelector('dialog[open]')).not.toBeNull();
  await click('Cancel', container.querySelector('dialog[open]'));
  expect(findButton('Resume')).toBeDefined();
  expect(store.getState().snapshot.ledger).toEqual([]);

  elapsedMs = 20_450;
  await click('End');
  await click('End session', container.querySelector('dialog[open]'));
  expect(JSON.parse(savedSnapshot).ledger).toMatchObject([{
    sessionId: 'test-session', date: '2026-01-02', durationMs: 450,
  }]);
});

/** FEAT-003 / TASK-003 / AC-003: Ending at zero shows no recorded time and leaves the ledger empty. */
test('shows explicit no-activity feedback for a zero-time end', async () => {
  const store = makeStore();
  store.dispatch({ type: 'start-session', workoutId: workout.id });
  await render(store);

  await click('End');
  elapsedMs = 10_000;
  await click('End session', container.querySelector('dialog[open]'));

  const heading = container.querySelector('.summary h2');
  expect(heading.textContent).toBe('Session ended early');
  expect(document.activeElement).toBe(heading);
  expect(container.querySelector('.summary .metric-number').textContent).toBe(activeDuration(0));
  expect(container.querySelector('.summary .card-body').textContent)
    .toBe('No active exercise time was recorded.');
  expect(JSON.parse(savedSnapshot)).toMatchObject({ checkpoint: null, ledger: [] });
});

/** 1fb325829d81470696a15aca20266e31 / TASK-002 / AC-002: Natural completion shows actual time and celebrates only once. */
/** FEAT-003 / TASK-003 / AC-003: Completion persists before celebration and keeps the reduced-motion summary usable. */
test('shows the natural completion summary without replaying its celebration on revisit', async () => {
  const store = makeStore();
  store.dispatch({ type: 'start-session', workoutId: workout.id });
  await render(store);
  elapsedMs = workout.durationMs;
  await act(() => {
    store.dispatch({ type: 'tick-session', sessionId: 'test-session', exerciseIndex: 0 });
  });
  expect(container.querySelector('.summary h2').textContent).toBe('Workout complete');
  expect(container.querySelector('.summary .metric-number').textContent)
    .toBe(activeDuration(workout.durationMs));
  const burst = container.querySelector('.burst');
  expect(burst.hidden).toBe(false);
  expect(burst.getAttribute('aria-hidden')).toBe('true');
  const entry = {
    id: 'session:test-session', sessionId: 'test-session', workoutId: workout.id,
    date: '2026-01-02', source: 'session', durationMs: workout.durationMs,
  };
  expect(JSON.parse(savedSnapshot)).toMatchObject({ checkpoint: null, ledger: [entry] });

  const style = document.createElement('style');
  style.textContent = readFileSync(
    join(dirname(expect.getState().testPath), '../styles/components.css'), 'utf8',
  );
  document.head.append(style);
  try {
    const reducedMotion = Array.from(style.sheet.cssRules).find((rule) => (
      rule.media?.mediaText === '(prefers-reduced-motion: reduce)'
    ));
    const hiddenInReducedMotion = Array.from(reducedMotion.cssRules).filter((rule) => (
      rule.style?.getPropertyValue('display') === 'none'
    ));
    expect(hiddenInReducedMotion.some((rule) => burst.matches(rule.selectorText))).toBe(true);
    const heading = container.querySelector('.summary h2');
    const back = findButton('Back to Today');
    expect(hiddenInReducedMotion.some((rule) => (
      heading.closest(rule.selectorText) || back.closest(rule.selectorText)
    ))).toBe(false);
    expect(document.activeElement).toBe(heading);
  } finally {
    style.remove();
  }

  await click('Back to Today');
  expect(window.location.hash).toBe('#/today');
  await routeTo('#/today');
  expect(container.querySelector('main h1').textContent).toBe('Today');
  await routeTo('#/live-session');
  expect(container.querySelector('.summary h2').textContent).toBe('Workout complete');
  expect(container.querySelector('.burst').hidden).toBe(true);
  expect(store.getState().snapshot.ledger).toEqual([entry]);
  expect(makeStore().getState()).toMatchObject({
    snapshot: { checkpoint: null, ledger: [entry] }, summary: null,
  });
});
