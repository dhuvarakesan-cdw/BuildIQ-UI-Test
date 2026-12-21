import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../App.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { selectSuggestedWorkout } from '../content/workouts.js';
import { selectActivityRange, selectDailyActivity, selectExerciseStreak } from '../domain/activity.js';
import { date, formatActivityNumber, shortDate } from '../formats.js';
import { createAppStore } from '../store/appStore.js';
import { addLocalDays, localDateKey } from '../store/localDate.js';
import { seedSnapshot, SNAPSHOT_KEY } from '../store/snapshot.js';

let container;
let root;
let dialogShim;
let matchMediaDescriptor;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2024, 1, 29, 12), doNotFake: ['queueMicrotask'] });
  matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '#/today');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  dialogShim = typeof HTMLDialogElement.prototype.showModal !== 'function';
  if (dialogShim) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
    HTMLDialogElement.prototype.close = function close() { this.open = false; };
  }
});

afterEach(async () => {
  await act(() => root.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
  if (matchMediaDescriptor) {
    Object.defineProperty(window, 'matchMedia', matchMediaDescriptor);
  } else {
    delete window.matchMedia;
  }
  container.remove();
  if (dialogShim) {
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
  }
  window.history.replaceState(null, '', '/');
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function renderToday({ empty = false, failSave = false } = {}) {
  const now = new Date();
  const today = localDateKey(now);
  const seed = seedSnapshot(now);
  let saved = JSON.stringify(empty ? { ...seed, sampleRows: [] } : seed);
  const storage = {
    getItem: (key) => (key === SNAPSHOT_KEY ? saved : null),
    setItem: jest.fn((key, value) => {
      if (key !== SNAPSHOT_KEY) return;
      if (failSave) throw new DOMException('Storage is full', 'QuotaExceededError');
      saved = value;
    }),
  };
  const openStore = () => createAppStore({ getStorage: () => storage });
  const store = openStore();
  await act(() => root.render(<StrictMode><App store={store} /></StrictMode>));
  return { store, today, openStore, storage };
}

async function reloadToday(openStore) {
  await act(() => root.unmount());
  root = createRoot(container);
  const store = openStore();
  await act(() => root.render(<StrictMode><App store={store} /></StrictMode>));
  return store;
}

function button(label, scope = container) {
  return Array.from(scope.querySelectorAll('button'))
    .find((element) => element.textContent.trim() === label);
}

function metric(label) {
  const card = Array.from(container.querySelectorAll('.metric-card'))
    .find((element) => element.querySelector('h3').textContent === label);
  return card.querySelector('.metric-number').textContent;
}

function ringValues() {
  return Array.from(container.querySelectorAll('.legend dd'), (element) => element.textContent);
}

async function click(element) {
  await act(() => element.click());
}

/** FEAT-001 / TASK-002 / AC-002: Today renders selector totals and keyboard-readable points. */
test('uses selector totals for the daily dashboard and all seven weekly points', async () => {
  const { store, today } = await renderToday();
  const { snapshot } = store.getState();
  const day = selectDailyActivity(snapshot, today);
  const number = formatActivityNumber;
  expect(ringValues()).toEqual([
    `${number(day.activeCalories)} / ${number(snapshot.targets.move)} kcal`,
    `${number(day.exerciseMs / MINUTE_MS)} / ${number(snapshot.targets.exercise)} min`,
    `${number(day.standHours)} / ${number(snapshot.targets.stand)} hr`,
  ]);
  expect(metric('Steps')).toBe(number(day.steps));
  expect(metric('Active calories')).toBe(`${number(day.activeCalories)} kcal`);
  expect(metric('Heart rate')).toBe(`${number(day.heartRateBpm)} bpm`);
  expect(metric('Sleep')).toBe(`${number(day.sleepHours)} hr`);
  const streak = selectExerciseStreak(snapshot, today);
  expect(container.querySelector('.streak h2').textContent).toBe(`${streak}-day exercise streak`);

  const week = selectActivityRange(snapshot, addLocalDays(today, -6), today);
  const points = Array.from(container.querySelectorAll('.chart-hit'));
  expect(points.map((point) => point.getAttribute('aria-label'))).toEqual(week.map((entry) => (
    `${date(entry.date)} · ${number(entry.activeCalories)} kcal`
  )));
  const lastPoint = points.at(-1);
  const firstPoint = points[0];
  await act(() => lastPoint.focus());
  expect(container.querySelector('.tooltip').textContent).toBe(lastPoint.getAttribute('aria-label'));
  await act(() => firstPoint.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  expect(container.querySelector('.tooltip').textContent).toBe(firstPoint.getAttribute('aria-label'));
  await act(() => firstPoint.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
  expect(container.querySelector('.tooltip').textContent).toBe(lastPoint.getAttribute('aria-label'));
  expect(container.querySelector('a.btn[href="#/progress"]').textContent).toBe('View progress');
});

/** FEAT-001 / TASK-002 / AC-002: Shared details show the same workout as the suggestion. */
test('opens and closes shared details for the workout shown on Today', async () => {
  await renderToday();
  const suggestion = selectSuggestedWorkout();
  expect(container.querySelector('.feature h2').textContent).toBe(suggestion.name);
  const trigger = button('View workout');
  await click(trigger);
  const dialog = container.querySelector('dialog[open]');
  expect(dialog.querySelector('h2').textContent).toBe('Workout Details');
  expect(dialog.querySelector('h3').textContent).toBe(suggestion.name);
  expect(dialog.querySelector('.dialog-body').textContent).toBe(suggestion.description);
  await click(button('Close', dialog));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

/** FEAT-001 / TASK-002 / AC-002: Saves update Today and unavailable metrics are distinct from zero. */
test('shows an empty week, then reflects validated activity and goal changes immediately', async () => {
  const { store, today } = await renderToday({ empty: true });
  expect(container.querySelector('.chart-card').textContent).toContain('No activity recorded.');
  expect(metric('Steps')).toBe('0');
  expect(metric('Heart rate')).toBe('Unavailable');
  expect(metric('Sleep')).toBe('Unavailable');
  expect(ringValues()[2]).toMatch(/^Unavailable \/ /);

  await click(button('Log activity'));
  const activity = container.querySelector('dialog[open]');
  const duration = activity.querySelector('[name="durationMinutes"]');
  await click(button('Save activity', activity));
  expect(duration.getAttribute('aria-invalid')).toBe('true');
  expect(store.getState().snapshot.ledger).toHaveLength(0);
  activity.querySelector('[name="activityType"]').value = 'walk';
  duration.value = '9';
  activity.querySelector('[name="activeCalories"]').value = '42';
  await click(button('Save activity', activity));
  expect(container.querySelector('dialog')).toBeNull();
  expect(metric('Steps')).toBe('0');
  expect(metric('Active calories')).toBe('42 kcal');
  expect(container.querySelector('.streak h2').textContent).toBe('1-day exercise streak');
  const lastPoint = Array.from(container.querySelectorAll('.chart-hit')).at(-1);
  expect(lastPoint.getAttribute('aria-label')).toBe(`${date(today)} · 42 kcal`);
  expect(container.querySelector('.chart-card').textContent).not.toContain('No activity recorded.');

  const { ledger } = store.getState().snapshot;
  await click(button('Edit daily goals'));
  const goals = container.querySelector('dialog[open]');
  goals.querySelector('[name="move"]').value = '40';
  await click(button('Save goals', goals));
  expect(container.querySelector('dialog')).toBeNull();
  expect(ringValues()[0]).toBe('42 / 40 kcal');
  expect(ringValues()[1]).toMatch(/^9 \/ /);
  expect(store.getState().snapshot.ledger).toEqual(ledger);
});

function expectFieldError(control) {
  expect(control.getAttribute('aria-invalid')).toBe('true');
  const error = document.getElementById(control.getAttribute('aria-describedby'));
  expect(error?.getAttribute('role')).toBe('alert');
  expect(error?.textContent).toBeTruthy();
}

/** FEAT-001 / TASK-003 / AC-003: Log Activity matches the digest and rejects invalid drafts. */
/** FEAT-001 / TASK-004 / AC-004: Invalid and canceled logs leave storage and totals untouched. */
test('keeps incomplete and invalid activity drafts local, then clears them on Cancel', async () => {
  const { store, today, storage } = await renderToday();
  const initial = store.getState();
  const initialRings = ringValues();
  const trigger = button('Log activity');
  await click(trigger);
  const dialog = container.querySelector('dialog[open]');
  expect(dialog.querySelector('h2').textContent).toBe('Log Activity');
  expect(dialog.querySelector('.dialog-body').textContent).toBe(
    `Record activity for ${date(today)}. Steps and active calories are optional.`,
  );
  const labels = Array.from(dialog.querySelectorAll('label'));
  expect(labels.map((label) => label.textContent)).toEqual([
    'Activity type', 'Duration (min)', 'Steps (optional)', 'Active calories (kcal, optional)',
  ]);
  const [type, duration, steps, calories] = labels.map((label) => label.control);
  expect(Array.from(type.options, (option) => option.textContent)).toEqual([
    'Choose an activity', 'Walking', 'Running', 'Cycling', 'Cardio', 'Strength', 'Mobility', 'Other',
  ]);
  expect([type, duration, steps, calories].map((control) => control.required)).toEqual([
    true, true, false, false,
  ]);
  expect([duration, steps, calories].map((control) => control.type)).toEqual([
    'number', 'number', 'number',
  ]);
  expect(Array.from(dialog.querySelectorAll('.dialog-actions button'),
    (action) => action.textContent)).toEqual(['Cancel', 'Save activity']);
  expect(dialog.querySelector('button[aria-label="Close dialog"]')).not.toBeNull();

  steps.value = '-1';
  calories.value = '2.5';
  await click(button('Save activity', dialog));
  [type, duration, steps, calories].forEach(expectFieldError);
  expect(dialog.open).toBe(true);
  expect(steps.value).toBe('-1');
  expect(store.getState()).toBe(initial);
  expect(ringValues()).toEqual(initialRings);
  expect(storage.setItem).not.toHaveBeenCalled();

  type.value = 'walk';
  duration.value = '7';
  steps.value = '240';
  calories.value = '18';
  await click(button('Cancel', dialog));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(store.getState()).toBe(initial);
  expect(ringValues()).toEqual(initialRings);
  expect(storage.setItem).not.toHaveBeenCalled();
  await click(trigger);
  const reopened = container.querySelector('dialog[open]');
  expect(Array.from(reopened.querySelectorAll('select, input'),
    (control) => control.value)).toEqual(['', '', '', '']);
  expect(reopened.querySelector('[aria-invalid]')).toBeNull();
});

/** FEAT-001 / TASK-003 / AC-003: Edit Daily Goals prefills, rejects invalid edits, and discards drafts. */
/** FEAT-001 / TASK-004 / AC-004: Invalid and dismissed goals never write or update targets. */
test('keeps goals prefilled on reopen and preserves all facts on invalid save or dismissal', async () => {
  const { store, storage } = await renderToday();
  const initial = store.getState();
  const initialRings = ringValues();
  const { move, exercise, stand } = initial.snapshot.targets;
  const expected = [move, exercise, stand].map(String);
  const trigger = button('Edit daily goals');
  await click(trigger);
  const dialog = container.querySelector('dialog[open]');
  expect(dialog.querySelector('h2').textContent).toBe('Edit Daily Goals');
  const labels = Array.from(dialog.querySelectorAll('label'));
  expect(labels.map((label) => label.textContent)).toEqual([
    'Move (kcal)', 'Exercise (min)', 'Stand (hr)',
  ]);
  const inputs = labels.map((label) => label.control);
  expect(inputs.map((input) => input.value)).toEqual(expected);
  expect(inputs.every((input) => input.required && input.type === 'number')).toBe(true);
  expect(Array.from(dialog.querySelectorAll('.dialog-actions button'),
    (action) => action.textContent)).toEqual(['Cancel', 'Save goals']);

  inputs[0].value = '';
  inputs[1].value = '0';
  inputs[2].value = '3.5';
  await click(button('Save goals', dialog));
  inputs.forEach(expectFieldError);
  expect(dialog.open).toBe(true);
  expect(store.getState()).toBe(initial);
  expect(storage.setItem).not.toHaveBeenCalled();

  await click(dialog.querySelector('button[aria-label="Close dialog"]'));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  await click(trigger);
  const reopened = container.querySelector('dialog[open]');
  expect(Array.from(reopened.querySelectorAll('input'), (input) => input.value)).toEqual(expected);
  expect(reopened.querySelector('[aria-invalid]')).toBeNull();
  reopened.querySelector('input').value = '1';
  await act(() => reopened.dispatchEvent(new Event('cancel', { cancelable: true })));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(store.getState()).toBe(initial);
  expect(ringValues()).toEqual(initialRings);
  expect(storage.setItem).not.toHaveBeenCalled();
});

/** FEAT-001 / TASK-003 / AC-003: Valid forms close and commit in memory if writes fail. */
/** FEAT-001 / TASK-004 / AC-004: Failed writes update this page but leave durable data unchanged. */
test('updates activity and goals, restores trigger focus, and warns when writes fail', async () => {
  const { store, storage, openStore } = await renderToday({ empty: true, failSave: true });
  const initial = storage.getItem(SNAPSHOT_KEY);
  const logTrigger = button('Log activity');
  await click(logTrigger);
  const activity = container.querySelector('dialog[open]');
  activity.querySelector('[name="activityType"]').value = 'walk';
  activity.querySelector('[name="durationMinutes"]').value = '12';
  await click(button('Save activity', activity));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(logTrigger);
  const { ledger } = store.getState().snapshot;
  expect(ledger).toHaveLength(1);
  expect(ledger[0]).toMatchObject({ activityType: 'walk', durationMs: 12 * MINUTE_MS });
  expect(ledger[0]).not.toHaveProperty('steps');
  expect(ledger[0]).not.toHaveProperty('activeCalories');
  expect(ringValues()[1]).toMatch(/^12 \/ /);
  expect(window.location.hash).toBe('#/today');
  expect(store.getState().persistence.status).toBe('save-failed');

  const goalsTrigger = button('Edit daily goals');
  await click(goalsTrigger);
  const goals = container.querySelector('dialog[open]');
  goals.querySelector('[name="exercise"]').value = '20';
  await click(button('Save goals', goals));
  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(goalsTrigger);
  expect(ringValues()[1]).toBe('12 / 20 min');
  expect(store.getState().snapshot.ledger).toEqual(ledger);
  expect(store.getState().persistence.status).toBe('save-failed');
  expect(container.querySelector('[role="status"] .notice')?.textContent)
    .toBe(store.getState().persistence.warning);
  expect(storage.setItem).toHaveBeenCalledTimes(2);
  expect(storage.getItem(SNAPSHOT_KEY)).toBe(initial);
  expect(openStore().getState().snapshot).toEqual(JSON.parse(initial));
});

/** FEAT-001 / TASK-004 / AC-004: Saves commit without animation and restore after reload. */
test.each([false, true])('saves and reloads activity and goals (reduced motion: %s)', async (
  reducedMotion,
) => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: jest.fn(() => ({ matches: reducedMotion })),
  });
  const frames = jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
  const { store, today, storage, openStore } = await renderToday({ empty: true });
  if (reducedMotion) {
    expect(frames).not.toHaveBeenCalled();
  } else {
    expect(frames).toHaveBeenCalled();
  }

  await click(button('Log activity'));
  const activity = container.querySelector('dialog[open]');
  activity.querySelector('[name="activityType"]').value = 'walk';
  activity.querySelector('[name="durationMinutes"]').value = '5';
  activity.querySelector('[name="steps"]').value = '240';
  activity.querySelector('[name="activeCalories"]').value = '65';
  await click(button('Save activity', activity));
  expect(container.querySelector('dialog')).toBeNull();
  expect(metric('Steps')).toBe('240');
  expect(metric('Active calories')).toBe('65 kcal');
  const beforeGoals = store.getState().snapshot;
  expect(beforeGoals.ledger).toEqual([{
    id: expect.any(String), source: 'manual', date: today, activityType: 'walk',
    durationMs: 5 * MINUTE_MS, steps: 240, activeCalories: 65,
  }]);
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  await click(button('Edit daily goals'));
  const goals = container.querySelector('dialog[open]');
  goals.querySelector('[name="move"]').value = '55';
  goals.querySelector('[name="exercise"]').value = '4';
  await click(button('Save goals', goals));
  expect(container.querySelector('dialog')).toBeNull();
  expect(window.location.hash).toBe('#/today');
  expect(ringValues().slice(0, 2)).toEqual(['65 / 55 kcal', '5 / 4 min']);
  const afterGoals = store.getState().snapshot;
  expect(afterGoals).toEqual({
    ...beforeGoals, targets: { ...beforeGoals.targets, move: 55, exercise: 4 },
  });
  expect(afterGoals.ledger).toBe(beforeGoals.ledger);
  expect(store.getState().persistence.status).toBe('saved');
  expect(storage.setItem).toHaveBeenCalledTimes(2);
  expect(JSON.parse(storage.getItem(SNAPSHOT_KEY))).toEqual(afterGoals);

  const reloaded = await reloadToday(openStore);
  expect(reloaded.getState().snapshot).toEqual(afterGoals);
  expect(ringValues().slice(0, 2)).toEqual(['65 / 55 kcal', '5 / 4 min']);
  const todayPoint = Array.from(container.querySelectorAll('.chart-hit')).at(-1);
  await act(() => todayPoint.focus());
  expect(container.querySelector('.tooltip')?.textContent).toBe(`${date(today)} · 65 kcal`);
  expect(storage.setItem).toHaveBeenCalledTimes(2);
});

/** FEAT-001 / TASK-004 / AC-004: Local midnight advances today's forms, totals and chart. */
test('rolls over at local midnight and keeps each save on its own calendar day', async () => {
  jest.setSystemTime(new Date(2024, 1, 29, 23, 59, 59));
  const { store } = await renderToday({ empty: true });
  const records = [
    { day: '2024-02-29', calories: '28' },
    { day: '2024-03-01', calories: '53' },
  ];

  async function save({ day, calories }) {
    await click(button('Log activity'));
    const dialog = container.querySelector('dialog[open]');
    expect(dialog.querySelector('.dialog-body').textContent).toContain(date(day));
    dialog.querySelector('[name="activityType"]').value = 'walk';
    dialog.querySelector('[name="durationMinutes"]').value = '2';
    dialog.querySelector('[name="activeCalories"]').value = calories;
    await click(button('Save activity', dialog));
    expect(metric('Active calories')).toBe(`${calories} kcal`);
  }

  await save(records[0]);
  await act(() => { jest.advanceTimersByTime(1_000); });
  expect(metric('Active calories')).toBe('0 kcal');
  expect(container.textContent).toContain(shortDate(records[1].day));
  await save(records[1]);

  expect(store.getState().snapshot.ledger.map(({ date: day, activeCalories }) => ({
    day, calories: String(activeCalories),
  }))).toEqual(records);
  const points = Array.from(container.querySelectorAll('.chart-hit'));
  expect(points).toHaveLength(7);
  expect(points[0].getAttribute('aria-label')).toBe(`${date('2024-02-24')} · 0 kcal`);
  expect(points.slice(-2).map((point) => point.getAttribute('aria-label'))).toEqual(
    records.map(({ day, calories }) => `${date(day)} · ${calories} kcal`),
  );
});
